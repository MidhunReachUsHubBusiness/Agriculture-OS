# Database Schema & Mongoose Conventions

## Connection Management

Implemented in `src/lib/db/connection.ts`:

- **`connectToDatabase()`**: Serverless-safe singleton using `globalThis.__mongooseCache` to reuse active connections across Next.js hot reloads and route handlers, configured with `strictQuery: true`, `bufferCommands: false`, `maxPoolSize: 10`, and `serverSelectionTimeoutMS: 5000`.
- **`checkDatabaseHealth()`**: Non-destructive health probe executing `{ ping: 1 }` against MongoDB Atlas when `MONGODB_URI` is configured.
- **`withTransaction(work)`**: Wraps critical multi-document operations (such as goods receipts, harvest warehouse intake, or sales dispatch) in a Mongoose `ClientSession` transaction (requires a replica set / MongoDB Atlas).

## Environment Requirements

Validated via `src/lib/env.ts` using Zod:
- `MONGODB_URI`: Must start with `mongodb://` or `mongodb+srv://` when set.
- `MONGODB_DB_NAME`: Defaults to `agriculture_erp`.
- `requireDatabaseEnv()` throws `ConfigurationError` (HTTP `503`) if a database operation is invoked before `MONGODB_URI` is configured, allowing static builds and UI development to start cleanly.

## Reusable Model & Schema Patterns

Implemented in `src/lib/db/base-schema.ts`:

### 1. Base Schema Options (`BASE_SCHEMA_OPTIONS`)
- `timestamps: true` (automatically maintains `createdAt` and `updatedAt`)
- `minimize: false`
- `toJSON` / `toObject` transforms normalize `_id` to string `id` and strip `_id` and `__v`.

### 2. Tenant Field Convention (`TENANT_FIELD_DEFINITION`)
Every organization-owned schema created via `createTenantSchema()` automatically includes:
```ts
organizationId: {
  type: Schema.Types.ObjectId,
  ref: "Organization",
  required: true,
  index: true,
  immutable: true,
}
```

### 3. Audit & Soft-Delete Convention (`AUDIT_FIELD_DEFINITION`)
Every schema created via `createBaseSchema()` or `createTenantSchema()` automatically includes:
- `createdBy`: `ObjectId` ref `User` (`default: null`)
- `updatedBy`: `ObjectId` ref `User` (`default: null`)
- `deletedAt`: `Date` (`default: null`) for non-destructive archival

### 4. Indexing Conventions (`applyTenantIndexes`)
Every multi-tenant schema automatically receives leading `organizationId` compound indexes:
- `{ organizationId: 1, createdAt: -1 }`
- `{ organizationId: 1, deletedAt: 1 }`
- Module-specific unique or lookup indexes must also lead with `organizationId` (e.g. `{ organizationId: 1, code: 1 }`).

### 5. HMR-Safe Model Registration (`getOrCreateModel`)
All Mongoose models must be exported using `getOrCreateModel(name, schema)` to prevent `OverwriteModelError` during Next.js development HMR.

## Concrete Collections Status

- **Phase 0**: No domain collections are registered yet (foundation conventions only).
- **Phase 1+**: `Organization`, `User`, `AuditLog`, and agricultural domain schemas will be documented here as each phase is implemented.
