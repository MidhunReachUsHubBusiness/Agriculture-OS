import "server-only";
import mongoose, { type ClientSession, type Mongoose } from "mongoose";
import { isDatabaseConfigured, requireDatabaseEnv } from "@/lib/env";

interface MongooseGlobalCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

declare global {
  var __mongooseCache: MongooseGlobalCache | undefined;
}

const globalCache: MongooseGlobalCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.__mongooseCache = globalCache;

/**
 * Establishes and caches a serverless-safe Mongoose connection to MongoDB Atlas.
 * Reuses the active connection across Next.js hot reloads and route invocations.
 */
export async function connectToDatabase(): Promise<Mongoose> {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  const { uri, dbName } = requireDatabaseEnv();

  if (!globalCache.promise) {
    mongoose.set("strictQuery", true);

    globalCache.promise = mongoose
      .connect(uri, {
        dbName,
        bufferCommands: false,
        maxPoolSize: 10,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      })
      .then((instance) => {
        globalCache.conn = instance;
        return instance;
      })
      .catch((error) => {
        globalCache.promise = null;
        globalCache.conn = null;
        throw error;
      });
  }

  return globalCache.promise;
}

export async function disconnectFromDatabase(): Promise<void> {
  if (globalCache.conn) {
    await mongoose.disconnect();
    globalCache.conn = null;
    globalCache.promise = null;
  }
}

export type DatabaseHealthStatus =
  | { configured: false; connected: false; latencyMs: null; state: "not_configured" }
  | { configured: true; connected: true; latencyMs: number; state: "connected" }
  | { configured: true; connected: false; latencyMs: null; state: "error"; message: string };

/**
 * Checks whether MongoDB credentials are configured and verifies live connectivity.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      latencyMs: null,
      state: "not_configured",
    };
  }

  const startedAt = Date.now();
  try {
    const instance = await connectToDatabase();
    if (!instance.connection.db) {
      return {
        configured: true,
        connected: false,
        latencyMs: null,
        state: "error",
        message: "Database handle unavailable",
      };
    }

    await instance.connection.db.admin().command({ ping: 1 });
    return {
      configured: true,
      connected: true,
      latencyMs: Date.now() - startedAt,
      state: "connected",
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      latencyMs: null,
      state: "error",
      message: error instanceof Error ? error.message : "Database health check failed",
    };
  }
}

/**
 * Executes an atomic multi-document workflow inside a MongoDB transaction session.
 * Requires a MongoDB replica set (standard on MongoDB Atlas).
 * Falls back gracefully only when running against a standalone local MongoDB
 * server that explicitly rejects transaction numbers.
 */
export async function withTransaction<T>(
  work: (session?: ClientSession) => Promise<T>
): Promise<T> {
  const instance = await connectToDatabase();
  const session = await instance.startSession();

  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: number }).code
        : undefined;

    if (
      code === 20 ||
      message.includes("Transaction numbers are only allowed on a replica set")
    ) {
      return work(undefined);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
