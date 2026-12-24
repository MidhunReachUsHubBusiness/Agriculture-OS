import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export type MembershipStatus = "active" | "suspended";

export interface MembershipDocument extends TenantDocumentFields {
  userId: Types.ObjectId;
  roleId: Types.ObjectId;
  status: MembershipStatus;
  joinedAt: Date;
  suspendedAt?: Date | null;
  suspendedReason?: string | null;
  invitedBy?: Types.ObjectId | null;
}

const membershipSchema = createTenantSchema<MembershipDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    roleId: {
      type: Schema.Types.ObjectId,
      ref: "Role",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    suspendedReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, userId: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      {
        fields: { userId: 1, status: 1, deletedAt: 1 },
      },
    ],
  }
);

export const MembershipModel = getOrCreateModel<MembershipDocument>(
  "Membership",
  membershipSchema
);
