import { Schema, type Types } from "mongoose";
import {
  createBaseSchema,
  getOrCreateModel,
  type BaseDocumentFields,
} from "@/lib/db/base-schema";

export interface AuditLogDocument extends BaseDocumentFields {
  organizationId?: Types.ObjectId | null;
  actorUserId?: Types.ObjectId | null;
  actorEmail?: string | null;
  action: string;
  resourceType:
    | "user"
    | "organization"
    | "membership"
    | "role"
    | "invitation"
    | "task"
    | "inventory"
    | "warehouse"
    | "supplier"
    | "procurement"
    | "employee"
    | "attendance"
    | "leave"
    | "wage"
    | "equipment"
    | "maintenance"
    | "fuel"
    | "harvest"
    | "storage"
    | "quality"
    | "wastage"
    | "customer"
    | "sales"
    | "invoice"
    | "payment"
    | "delivery"
    | "finance"
    | "notification"
    | "integration"
    | "job"
    | "auth"
    | "upload";
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

const auditLogSchema = createBaseSchema<AuditLogDocument>({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    default: null,
    index: true,
  },
  actorUserId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true,
  },
  actorEmail: {
    type: String,
    trim: true,
    lowercase: true,
    default: null,
  },
  action: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
    index: true,
  },
  resourceType: {
    type: String,
    required: true,
    enum: [
      "user",
      "organization",
      "membership",
      "role",
      "invitation",
      "task",
      "inventory",
      "warehouse",
      "supplier",
      "procurement",
      "employee",
      "attendance",
      "leave",
      "wage",
      "equipment",
      "maintenance",
      "fuel",
      "harvest",
      "storage",
      "quality",
      "wastage",
      "customer",
      "sales",
      "invoice",
      "payment",
      "delivery",
      "finance",
      "notification",
      "integration",
      "job",
      "auth",
      "upload",
    ],
    index: true,
  },
  resourceId: {
    type: String,
    default: null,
  },
  metadata: {
    type: Schema.Types.Mixed,
    default: {},
  },
  ipAddress: {
    type: String,
    default: null,
  },
  userAgent: {
    type: String,
    default: null,
  },
});

auditLogSchema.index({ organizationId: 1, createdAt: -1 });
auditLogSchema.index({ actorUserId: 1, createdAt: -1 });
auditLogSchema.index({ organizationId: 1, action: 1, createdAt: -1 });

export const AuditLogModel = getOrCreateModel<AuditLogDocument>(
  "AuditLog",
  auditLogSchema
);
