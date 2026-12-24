import mongoose, {
  Schema,
  type IndexDefinition,
  type IndexOptions,
  type Model,
  type SchemaDefinition,
  type SchemaOptions,
  type Types,
} from "mongoose";

/**
 * Common fields present on every database record with timestamps and soft-delete metadata.
 */
export interface BaseDocumentFields {
  _id: Types.ObjectId;
  id?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;
  deletedAt?: Date | null;
}

/**
 * Standard fields required on every organization-owned (multi-tenant) record.
 */
export interface TenantDocumentFields extends BaseDocumentFields {
  organizationId: Types.ObjectId;
}

export const TENANT_FIELD_DEFINITION = {
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    required: [true, "organizationId is required for tenant isolation"],
    index: true,
    immutable: true,
  },
} as const;

export const AUDIT_FIELD_DEFINITION = {
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  deletedAt: {
    type: Date,
    default: null,
  },
} as const;

function serializeTransform(
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> {
  if (ret._id !== undefined && ret._id !== null) {
    ret.id = String(ret._id);
  }
  delete ret._id;
  delete ret.__v;
  return ret;
}

export const BASE_SCHEMA_OPTIONS: SchemaOptions = {
  timestamps: true,
  minimize: false,
  toJSON: {
    virtuals: true,
    transform: serializeTransform,
  },
  toObject: {
    virtuals: true,
    transform: serializeTransform,
  },
};

export interface IndexSpec {
  fields: IndexDefinition;
  options?: IndexOptions;
}

/**
 * Applies standard multi-tenant compound indexes so organization-scoped
 * listings and soft-delete queries always use leading organizationId indexes.
 */
export function applyTenantIndexes<T>(
  schema: Schema<T>,
  additionalIndexes: IndexSpec[] = []
): Schema<T> {
  schema.index({ organizationId: 1, createdAt: -1 });
  schema.index({ organizationId: 1, deletedAt: 1 });

  for (const spec of additionalIndexes) {
    schema.index(spec.fields, spec.options);
  }

  return schema;
}

/**
 * Creates a base Mongoose schema with standardized timestamps, audit fields,
 * and serialization conventions (used for root entities like Organization).
 */
export function createBaseSchema<T extends BaseDocumentFields = BaseDocumentFields>(
  definition: SchemaDefinition<Omit<T, keyof BaseDocumentFields>>,
  options: SchemaOptions = {}
): Schema<T> {
  const schema = new Schema(
    {
      ...definition,
      ...AUDIT_FIELD_DEFINITION,
    } as Record<string, unknown>,
    {
      ...BASE_SCHEMA_OPTIONS,
      ...options,
    }
  );

  return schema as unknown as Schema<T>;
}

/**
 * Creates a multi-tenant Mongoose schema enforcing:
 * - required immutable `organizationId` reference
 * - standard `createdAt` / `updatedAt` timestamps
 * - `createdBy` / `updatedBy` / `deletedAt` audit fields
 * - leading `organizationId` compound indexes
 */
export function createTenantSchema<T extends TenantDocumentFields>(
  definition: SchemaDefinition<Omit<T, keyof TenantDocumentFields>>,
  options: {
    schemaOptions?: SchemaOptions;
    indexes?: IndexSpec[];
  } = {}
): Schema<T> {
  const schema = new Schema(
    {
      ...TENANT_FIELD_DEFINITION,
      ...definition,
      ...AUDIT_FIELD_DEFINITION,
    } as Record<string, unknown>,
    {
      ...BASE_SCHEMA_OPTIONS,
      ...options.schemaOptions,
    }
  ) as unknown as Schema<T>;

  return applyTenantIndexes(schema, options.indexes);
}

/**
 * Hot-reload safe Mongoose model registration helper for Next.js.
 */
export function getOrCreateModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}
