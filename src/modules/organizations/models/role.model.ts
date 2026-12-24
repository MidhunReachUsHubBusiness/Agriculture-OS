import { PERMISSIONS, type Permission } from "@/lib/auth/types";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface RoleDocument extends TenantDocumentFields {
  name: string;
  slug: string;
  description?: string | null;
  permissions: Permission[];
  isSystem: boolean;
  isOwnerRole: boolean;
}

const roleSchema = createTenantSchema<RoleDocument>(
  {
    name: {
      type: String,
      required: [true, "Role name is required"],
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: [true, "Role slug is required"],
      trim: true,
      lowercase: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: null,
    },
    permissions: {
      type: [String],
      enum: [...PERMISSIONS],
      default: [],
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    isOwnerRole: {
      type: Boolean,
      default: false,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, slug: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      {
        fields: { organizationId: 1, name: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
    ],
  }
);

export const RoleModel = getOrCreateModel<RoleDocument>("Role", roleSchema);
