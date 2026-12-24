import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { z } from "zod";
import {
  getEnv,
  isDatabaseConfigured,
  isStorageConfigured,
  requireDatabaseEnv,
} from "@/lib/env";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  buildTenantContext,
  hasPermission,
  INITIAL_ROLE_MAP,
  withTenantFilter,
} from "@/lib/auth";
import { createTenantSchema, type TenantDocumentFields } from "@/lib/db/base-schema";
import {
  ConfigurationError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/lib/utils/errors";
import { apiOk, handleApiError } from "@/lib/utils/api-response";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import {
  dateRangeSchema,
  objectIdSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";

describe("Phase 0 Foundation - Environment Validation", () => {
  it("parses safe defaults when optional credentials are omitted", () => {
    const env = getEnv({ NODE_ENV: "test" } as unknown as NodeJS.ProcessEnv);
    expect(env.NEXT_PUBLIC_APP_NAME).toBe("AgriCore ERP");
    expect(env.MONGODB_DB_NAME).toBe("agriculture_erp");
    expect(env.MONGODB_URI).toBeUndefined();
    expect(isDatabaseConfigured({ NODE_ENV: "test" } as unknown as NodeJS.ProcessEnv)).toBe(false);
  });

  it("rejects malformed MongoDB connection strings", () => {
    expect(() =>
      getEnv({
        NODE_ENV: "test",
        MONGODB_URI: "postgres://localhost:5432/db",
      } as unknown as NodeJS.ProcessEnv)
    ).toThrow(ConfigurationError);
  });

  it("requires MONGODB_URI when database connectivity is requested", () => {
    expect(() =>
      requireDatabaseEnv({ NODE_ENV: "test" } as unknown as NodeJS.ProcessEnv)
    ).toThrow(ConfigurationError);

    const cfg = requireDatabaseEnv({
      NODE_ENV: "test",
      MONGODB_URI: "mongodb+srv://cluster.example.mongodb.net/agri",
      MONGODB_DB_NAME: "agri_prod",
    } as unknown as NodeJS.ProcessEnv);

    expect(cfg.uri).toContain("mongodb+srv://");
    expect(cfg.dbName).toBe("agri_prod");
  });

  it("evaluates storage provider completeness accurately", () => {
    expect(
      isStorageConfigured({
        NODE_ENV: "test",
        STORAGE_PROVIDER: "s3",
        S3_BUCKET: "agri-docs",
        S3_ACCESS_KEY_ID: "key",
        S3_SECRET_ACCESS_KEY: "secret",
      } as unknown as NodeJS.ProcessEnv)
    ).toBe(true);

    expect(
      isStorageConfigured({
        NODE_ENV: "test",
        STORAGE_PROVIDER: "cloudinary",
        CLOUDINARY_CLOUD_NAME: "demo",
      } as unknown as NodeJS.ProcessEnv)
    ).toBe(false);
  });
});

describe("Phase 0 & Phase 1 - Multi-Tenant & Granular RBAC Contracts", () => {
  const sampleUser = {
    id: "user_1",
    email: "manager@example.com",
    name: "Farm Manager",
    activeOrganizationId: "org_abc",
    activeOrganizationName: "Green Valley Farms",
    activeRoleId: "role_fm",
    activeRoleName: "Farm Manager",
    permissions: ["farms.view", "farms.create", "crops.view"] as const,
  };

  it("builds strict TenantContext and rejects unauthenticated or unscoped sessions", () => {
    expect(() => buildTenantContext(null)).toThrow(UnauthorizedError);
    expect(() =>
      buildTenantContext({
        ...sampleUser,
        activeOrganizationId: null,
        permissions: [...sampleUser.permissions],
      })
    ).toThrow(ForbiddenError);

    const ctx = buildTenantContext(
      { ...sampleUser, permissions: [...sampleUser.permissions] },
      "farms.create"
    );
    expect(ctx.organizationId).toBe("org_abc");
    expect(ctx.userId).toBe("user_1");
  });

  it("enforces granular permissions cleanly", () => {
    const ownerPerms = INITIAL_ROLE_MAP["organization-owner"].permissions;
    const workerPerms = INITIAL_ROLE_MAP["field-worker"].permissions;

    expect(hasPermission(ownerPerms, "organization.manage")).toBe(true);
    expect(hasPermission(workerPerms, "farms.create")).toBe(false);
    expect(() => assertPermission(workerPerms, "finance.manage")).toThrow(
      ForbiddenError
    );
  });

  it("injects organizationId and soft-delete filters into database queries", () => {
    const filter = withTenantFilter("org_abc", { status: "active" });
    expect(filter).toEqual({
      status: "active",
      organizationId: "org_abc",
      deletedAt: null,
    });

    const orgId = new Types.ObjectId();
    expect(() => assertRecordBelongsToTenant(orgId, orgId.toString())).not.toThrow();
    expect(() => assertRecordBelongsToTenant(orgId, "other_org")).toThrow(ForbiddenError);
  });
});

describe("Phase 0 Foundation - Mongoose Tenant Schema Conventions", () => {
  interface SampleTenantDoc extends TenantDocumentFields {
    name: string;
  }

  it("attaches organizationId, timestamps, audit fields, and tenant compound indexes", () => {
    const schema = createTenantSchema<SampleTenantDoc>(
      { name: { type: String, required: true } },
      { indexes: [{ fields: { organizationId: 1, name: 1 }, options: { unique: true } }] }
    );

    expect(schema.path("organizationId")).toBeDefined();
    expect(schema.path("organizationId").options.required).toBeTruthy();
    expect(schema.path("organizationId").options.immutable).toBe(true);
    expect(schema.path("createdAt")).toBeDefined();
    expect(schema.path("updatedAt")).toBeDefined();
    expect(schema.path("createdBy")).toBeDefined();
    expect(schema.path("updatedBy")).toBeDefined();
    expect(schema.path("deletedAt")).toBeDefined();

    const indexes = schema.indexes();
    expect(indexes.some(([fields]) => "organizationId" in fields && "createdAt" in fields)).toBe(true);
    expect(indexes.some(([fields]) => "organizationId" in fields && "deletedAt" in fields)).toBe(true);
    expect(indexes.some(([fields]) => "organizationId" in fields && "name" in fields)).toBe(true);
  });
});

describe("Phase 0 Foundation - Validations, Pagination, and API Responses", () => {
  it("validates common Zod primitives", () => {
    expect(objectIdSchema.safeParse("507f1f77bcf86cd799439011").success).toBe(true);
    expect(objectIdSchema.safeParse("bad-id").success).toBe(false);

    const parsedPage = paginationQuerySchema.parse({ page: "2", limit: "25" });
    expect(parsedPage.page).toBe(2);
    expect(parsedPage.limit).toBe(25);

    expect(
      dateRangeSchema.safeParse({ from: "2026-06-10", to: "2026-06-01" }).success
    ).toBe(false);
  });

  it("normalizes pagination limits and allowlisted sort columns", () => {
    const normalized = normalizePagination(
      { page: 3, limit: 999, sortBy: "__proto__", sortOrder: "asc" },
      ["createdAt", "name"]
    );

    expect(normalized.page).toBe(3);
    expect(normalized.limit).toBe(100);
    expect(normalized.skip).toBe(200);
    expect(normalized.sortBy).toBe("createdAt");
    expect(normalized.sortRecord).toEqual({ createdAt: 1 });

    const meta = buildPaginationMeta(2, 10, 25);
    expect(meta).toEqual({
      page: 2,
      limit: 10,
      totalItems: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });

  it("formats standardized API success and error responses", async () => {
    const okRes = apiOk({ ok: true });
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ success: true, data: { ok: true }, error: null });

    const notFoundRes = handleApiError(new NotFoundError("Farm missing"));
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      success: false,
      data: null,
      error: { code: "NOT_FOUND", message: "Farm missing" },
    });

    const zodSchema = z.object({ email: z.string().email() });
    const parsed = zodSchema.safeParse({ email: "invalid" });
    if (!parsed.success) {
      const zodRes = handleApiError(parsed.error);
      expect(zodRes.status).toBe(400);
      const json = await zodRes.json();
      expect(json.error?.code).toBe("VALIDATION_ERROR");
      expect(json.error?.details?.email?.length).toBeGreaterThan(0);
    }

    const dupRes = handleApiError({ code: 11000 });
    expect(dupRes.status).toBe(409);
  });
});
