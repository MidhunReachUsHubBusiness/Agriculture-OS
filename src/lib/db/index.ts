export {
  connectToDatabase,
  disconnectFromDatabase,
  checkDatabaseHealth,
  withTransaction,
  type DatabaseHealthStatus,
} from "./connection";

export {
  TENANT_FIELD_DEFINITION,
  AUDIT_FIELD_DEFINITION,
  BASE_SCHEMA_OPTIONS,
  applyTenantIndexes,
  createBaseSchema,
  createTenantSchema,
  getOrCreateModel,
  type BaseDocumentFields,
  type TenantDocumentFields,
  type IndexSpec,
} from "./base-schema";
