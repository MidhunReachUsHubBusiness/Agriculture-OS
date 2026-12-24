/**
 * Central model conventions export.
 * Concrete business module Mongoose models will be registered inside
 * `src/modules/<module>/models/` starting in Phase 1+.
 */
export {
  TENANT_FIELD_DEFINITION,
  AUDIT_FIELD_DEFINITION,
  BASE_SCHEMA_OPTIONS,
  createBaseSchema,
  createTenantSchema,
  applyTenantIndexes,
  getOrCreateModel,
  type BaseDocumentFields,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
