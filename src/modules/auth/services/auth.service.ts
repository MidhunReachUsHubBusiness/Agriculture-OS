import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import type { AuthSessionUser, Permission } from "@/lib/auth/types";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/utils/errors";
import { UserModel, type UserDocument } from "../models/user.model";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { RoleModel } from "@/modules/organizations/models/role.model";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from "../utils/crypto";
import { recordAuditLog } from "./audit.service";
import type {
  RegisterInput,
  UpdateProfileInput,
} from "../schemas/auth.schema";

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  avatarUrl: string | null;
  status: "active" | "suspended";
  activeOrganizationId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

function toUserProfileDTO(user: UserDocument): UserProfileDTO {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    jobTitle: user.jobTitle ?? null,
    avatarUrl: user.avatarUrl ?? null,
    status: user.status,
    activeOrganizationId: user.activeOrganizationId
      ? String(user.activeOrganizationId)
      : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Resolves the user's active organization context from MongoDB.
 * Falls back to their first active membership if activeOrganizationId is unset or invalid.
 */
export async function resolveUserSessionSnapshot(
  userId: string,
  preferredOrganizationId?: string | null
): Promise<{
  activeOrganizationId: string | null;
  activeOrganizationName: string | null;
  activeRoleId: string | null;
  activeRoleName: string | null;
  permissions: Permission[];
}> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    deletedAt: null,
    status: "active",
  }).lean();

  if (!user) {
    throw new UnauthorizedError("User account is inactive or no longer exists");
  }

  const candidateOrgId =
    preferredOrganizationId ??
    (user.activeOrganizationId ? String(user.activeOrganizationId) : null);

  let activeMembership = candidateOrgId
    ? await MembershipModel.findOne({
        userId: user._id,
        organizationId: new Types.ObjectId(candidateOrgId),
        status: "active",
        deletedAt: null,
      }).lean()
    : null;

  if (!activeMembership) {
    activeMembership = await MembershipModel.findOne({
      userId: user._id,
      status: "active",
      deletedAt: null,
    })
      .sort({ joinedAt: 1 })
      .lean();
  }

  if (!activeMembership) {
    if (user.activeOrganizationId) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { activeOrganizationId: null } }
      );
    }
    return {
      activeOrganizationId: null,
      activeOrganizationName: null,
      activeRoleId: null,
      activeRoleName: null,
      permissions: [],
    };
  }

  const [organization, role] = await Promise.all([
    OrganizationModel.findOne({
      _id: activeMembership.organizationId,
      status: "active",
      deletedAt: null,
    }).lean(),
    RoleModel.findOne({
      _id: activeMembership.roleId,
      organizationId: activeMembership.organizationId,
      deletedAt: null,
    }).lean(),
  ]);

  if (!organization || !role) {
    return {
      activeOrganizationId: null,
      activeOrganizationName: null,
      activeRoleId: null,
      activeRoleName: null,
      permissions: [],
    };
  }

  if (
    !user.activeOrganizationId ||
    String(user.activeOrganizationId) !== String(organization._id)
  ) {
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { activeOrganizationId: organization._id } }
    );
  }

  return {
    activeOrganizationId: String(organization._id),
    activeOrganizationName: organization.name,
    activeRoleId: String(role._id),
    activeRoleName: role.name,
    permissions: [...(role.permissions ?? [])],
  };
}

export async function registerUser(
  input: RegisterInput,
  requestMeta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<UserProfileDTO> {
  await connectToDatabase();

  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({
    email: normalizedEmail,
    deletedAt: null,
  }).lean();

  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);
  const created = await UserModel.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    phone: input.phone?.trim() || null,
    jobTitle: input.jobTitle?.trim() || null,
    status: "active",
  });

  await recordAuditLog({
    actorUserId: String(created._id),
    actorEmail: created.email,
    action: "auth.register",
    resourceType: "user",
    resourceId: String(created._id),
    ipAddress: requestMeta?.ipAddress,
    userAgent: requestMeta?.userAgent,
  });

  return toUserProfileDTO(created);
}

export async function verifyUserCredentials(
  email: string,
  password: string,
  requestMeta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<AuthSessionUser> {
  await connectToDatabase();

  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({
    email: normalizedEmail,
    deletedAt: null,
  }).select("+passwordHash");

  if (!user) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (user.status !== "active") {
    throw new ForbiddenError("Your user account is currently suspended");
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  await UserModel.updateOne(
    { _id: user._id },
    { $set: { lastLoginAt: new Date() } }
  );

  const snapshot = await resolveUserSessionSnapshot(String(user._id));

  await recordAuditLog({
    organizationId: snapshot.activeOrganizationId,
    actorUserId: String(user._id),
    actorEmail: user.email,
    action: "auth.login",
    resourceType: "auth",
    resourceId: String(user._id),
    ipAddress: requestMeta?.ipAddress,
    userAgent: requestMeta?.userAgent,
  });

  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    ...snapshot,
  };
}

export async function requestPasswordReset(
  email: string,
  baseUrl: string,
  requestMeta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{
  accepted: true;
  devResetUrl?: string;
}> {
  await connectToDatabase();

  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({
    email: normalizedEmail,
    deletedAt: null,
    status: "active",
  });

  if (!user) {
    // Non-enumerating response: do not reveal whether the email exists.
    return { accepted: true };
  }

  const { rawToken, tokenHash } = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpiresAt = expiresAt;
  await user.save();

  const cleanBase = baseUrl.replace(/\/$/, "");
  const resetUrl = `${cleanBase}/reset-password?token=${rawToken}`;

  await recordAuditLog({
    organizationId: user.activeOrganizationId
      ? String(user.activeOrganizationId)
      : null,
    actorUserId: String(user._id),
    actorEmail: user.email,
    action: "auth.password_reset_request",
    resourceType: "auth",
    resourceId: String(user._id),
    ipAddress: requestMeta?.ipAddress,
    userAgent: requestMeta?.userAgent,
  });

  if (process.env.NODE_ENV !== "production") {
    console.info(`[DEV_PASSWORD_RESET] ${user.email}: ${resetUrl}`);
  }

  return {
    accepted: true,
    ...(process.env.NODE_ENV !== "production" ? { devResetUrl: resetUrl } : {}),
  };
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string,
  requestMeta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<void> {
  await connectToDatabase();

  const tokenHash = hashOpaqueToken(rawToken.trim());
  const user = await UserModel.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    deletedAt: null,
    status: "active",
  }).select("+passwordResetTokenHash +passwordResetExpiresAt +passwordHash");

  if (!user) {
    throw new ValidationError("Reset token is invalid or has expired");
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  await recordAuditLog({
    organizationId: user.activeOrganizationId
      ? String(user.activeOrganizationId)
      : null,
    actorUserId: String(user._id),
    actorEmail: user.email,
    action: "auth.password_reset",
    resourceType: "auth",
    resourceId: String(user._id),
    ipAddress: requestMeta?.ipAddress,
    userAgent: requestMeta?.userAgent,
  });
}

export async function getUserProfile(userId: string): Promise<UserProfileDTO> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    deletedAt: null,
  });

  if (!user) {
    throw new NotFoundError("User profile not found");
  }

  return toUserProfileDTO(user);
}

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<UserProfileDTO> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    deletedAt: null,
  });

  if (!user) {
    throw new NotFoundError("User profile not found");
  }

  user.name = input.name.trim();
  user.phone = input.phone?.trim() || null;
  user.jobTitle = input.jobTitle?.trim() || null;
  user.avatarUrl = input.avatarUrl?.trim() || null;
  user.updatedBy = user._id;
  await user.save();

  await recordAuditLog({
    organizationId: user.activeOrganizationId
      ? String(user.activeOrganizationId)
      : null,
    actorUserId: String(user._id),
    actorEmail: user.email,
    action: "user.profile_update",
    resourceType: "user",
    resourceId: String(user._id),
  });

  return toUserProfileDTO(user);
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    deletedAt: null,
    status: "active",
  }).select("+passwordHash");

  if (!user) {
    throw new NotFoundError("User not found");
  }

  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) {
    throw new ValidationError("Current password is incorrect");
  }

  user.passwordHash = await hashPassword(newPassword);
  user.updatedBy = user._id;
  await user.save();

  await recordAuditLog({
    organizationId: user.activeOrganizationId
      ? String(user.activeOrganizationId)
      : null,
    actorUserId: String(user._id),
    actorEmail: user.email,
    action: "auth.password_change",
    resourceType: "auth",
    resourceId: String(user._id),
  });
}
