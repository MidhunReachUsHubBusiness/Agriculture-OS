import { Schema, type Types } from "mongoose";
import {
  createBaseSchema,
  getOrCreateModel,
  type BaseDocumentFields,
} from "@/lib/db/base-schema";

export interface UserDocument extends BaseDocumentFields {
  name: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  status: "active" | "suspended";
  activeOrganizationId?: Types.ObjectId | null;
  passwordResetTokenHash?: string | null;
  passwordResetExpiresAt?: Date | null;
  lastLoginAt?: Date | null;
  emailVerifiedAt?: Date | null;
}

const userSchema = createBaseSchema<UserDocument>({
  name: {
    type: String,
    required: [true, "Full name is required"],
    trim: true,
    maxlength: 120,
  },
  email: {
    type: String,
    required: [true, "Email address is required"],
    trim: true,
    lowercase: true,
    maxlength: 254,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 40,
    default: null,
  },
  jobTitle: {
    type: String,
    trim: true,
    maxlength: 100,
    default: null,
  },
  avatarUrl: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: null,
  },
  status: {
    type: String,
    enum: ["active", "suspended"],
    default: "active",
    index: true,
  },
  activeOrganizationId: {
    type: Schema.Types.ObjectId,
    ref: "Organization",
    default: null,
  },
  passwordResetTokenHash: {
    type: String,
    default: null,
    select: false,
  },
  passwordResetExpiresAt: {
    type: Date,
    default: null,
    select: false,
  },
  lastLoginAt: {
    type: Date,
    default: null,
  },
  emailVerifiedAt: {
    type: Date,
    default: null,
  },
});

userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } }
);
userSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

export const UserModel = getOrCreateModel<UserDocument>("User", userSchema);
