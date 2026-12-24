import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface InvitationDocument extends TenantDocumentFields {
  email: string;
  roleId: Types.ObjectId;
  invitedBy: Types.ObjectId;
  tokenHash: string;
  status: InvitationStatus;
  expiresAt: Date;
  acceptedAt?: Date | null;
  acceptedBy?: Types.ObjectId | null;
}

const invitationSchema = createTenantSchema<InvitationDocument>(
  {
    email: {
      type: String,
      required: [true, "Invitee email is required"],
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    roleId: {
      type: Schema.Types.ObjectId,
      ref: "Role",
      required: true,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "revoked", "expired"],
      default: "pending",
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    acceptedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, email: 1, status: 1 },
      },
    ],
  }
);

export const InvitationModel = getOrCreateModel<InvitationDocument>(
  "Invitation",
  invitationSchema
);
