import { Types } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from "@/modules/auth/utils/crypto";
import {
  InvitationModel,
  type InvitationStatus,
} from "../models/invitation.model";
import { MembershipModel } from "../models/membership.model";
import { OrganizationModel } from "../models/organization.model";
import { RoleModel } from "../models/role.model";
import type { CreateInvitationInput } from "../schemas/organization.schema";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface InvitationDTO {
  id: string;
  organizationId: string;
  email: string;
  roleId: string;
  roleName: string;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
}

export interface CreatedInvitationDTO extends InvitationDTO {
  inviteUrl: string;
}

export interface InvitationPreviewDTO {
  organizationId: string;
  organizationName: string;
  email: string;
  roleName: string;
  expiresAt: string;
  status: InvitationStatus;
}

export async function listOrganizationInvitations(
  context: TenantContext
): Promise<InvitationDTO[]> {
  assertPermission(context.permissions, "invitations.view");
  await connectToDatabase();

  const now = new Date();
  await InvitationModel.updateMany(
    withTenantFilter(context.organizationId, {
      status: "pending",
      expiresAt: { $lte: now },
    }),
    { $set: { status: "expired" } }
  );

  const invitations = await InvitationModel.find(
    withTenantFilter(context.organizationId)
  )
    .sort({ createdAt: -1 })
    .lean();

  const roleIds = invitations.map((inv) => inv.roleId);
  const roles = await RoleModel.find({
    _id: { $in: roleIds },
    organizationId: new Types.ObjectId(context.organizationId),
  }).lean();
  const roleMap = new Map(roles.map((r) => [String(r._id), r.name]));

  return invitations.map((inv) => ({
    id: String(inv._id),
    organizationId: String(inv.organizationId),
    email: inv.email,
    roleId: String(inv.roleId),
    roleName: roleMap.get(String(inv.roleId)) ?? "Assigned Role",
    status: inv.status,
    expiresAt: inv.expiresAt.toISOString(),
    createdAt: inv.createdAt.toISOString(),
    acceptedAt: inv.acceptedAt ? inv.acceptedAt.toISOString() : null,
  }));
}

export async function createOrganizationInvitation(
  context: TenantContext,
  input: CreateInvitationInput,
  baseUrl: string
): Promise<CreatedInvitationDTO> {
  assertPermission(context.permissions, "invitations.manage");
  await connectToDatabase();

  const normalizedEmail = input.email.trim().toLowerCase();

  const role = await RoleModel.findOne({
    _id: new Types.ObjectId(input.roleId),
    deletedAt: null,
  });

  if (!role) {
    throw new NotFoundError("Selected role not found");
  }
  assertRecordBelongsToTenant(role.organizationId, context.organizationId);

  const existingUser = await UserModel.findOne({
    email: normalizedEmail,
    deletedAt: null,
  }).lean();

  if (existingUser) {
    const existingMembership = await MembershipModel.findOne(
      withTenantFilter(context.organizationId, {
        userId: existingUser._id,
      })
    ).lean();
    if (existingMembership) {
      throw new ConflictError(
        "A user with this email is already a member of this organization"
      );
    }
  }

  // Revoke previous pending invitations for the same email in this organization.
  await InvitationModel.updateMany(
    withTenantFilter(context.organizationId, {
      email: normalizedEmail,
      status: "pending",
    }),
    {
      $set: {
        status: "revoked",
        updatedBy: new Types.ObjectId(context.userId),
      },
    }
  );

  const { rawToken, tokenHash } = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const invitation = await InvitationModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    email: normalizedEmail,
    roleId: role._id,
    invitedBy: new Types.ObjectId(context.userId),
    tokenHash,
    status: "pending",
    expiresAt,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "invitation.create",
    resourceType: "invitation",
    resourceId: String(invitation._id),
    metadata: { email: normalizedEmail, roleName: role.name },
  });

  const cleanBase = baseUrl.replace(/\/$/, "");
  return {
    id: String(invitation._id),
    organizationId: String(invitation.organizationId),
    email: invitation.email,
    roleId: String(role._id),
    roleName: role.name,
    status: invitation.status,
    expiresAt: invitation.expiresAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
    acceptedAt: null,
    inviteUrl: `${cleanBase}/invitations/accept?token=${rawToken}`,
  };
}

export async function revokeOrganizationInvitation(
  context: TenantContext,
  invitationId: string
): Promise<void> {
  assertPermission(context.permissions, "invitations.manage");
  await connectToDatabase();

  const invitation = await InvitationModel.findOne({
    _id: new Types.ObjectId(invitationId),
    deletedAt: null,
  });

  if (!invitation) {
    throw new NotFoundError("Invitation not found");
  }
  assertRecordBelongsToTenant(invitation.organizationId, context.organizationId);

  if (invitation.status !== "pending") {
    throw new ConflictError("Only pending invitations can be revoked");
  }

  invitation.status = "revoked";
  invitation.updatedBy = new Types.ObjectId(context.userId);
  await invitation.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "invitation.revoke",
    resourceType: "invitation",
    resourceId: String(invitation._id),
    metadata: { email: invitation.email },
  });
}

export async function getInvitationPreviewByToken(
  rawToken: string
): Promise<InvitationPreviewDTO> {
  await connectToDatabase();

  const tokenHash = hashOpaqueToken(rawToken.trim());
  const invitation = await InvitationModel.findOne({
    tokenHash,
    deletedAt: null,
  }).lean();

  if (!invitation) {
    throw new NotFoundError("Invitation link is invalid");
  }

  let effectiveStatus = invitation.status;
  if (effectiveStatus === "pending" && invitation.expiresAt <= new Date()) {
    effectiveStatus = "expired";
  }

  const [org, role] = await Promise.all([
    OrganizationModel.findOne({
      _id: invitation.organizationId,
      deletedAt: null,
    }).lean(),
    RoleModel.findOne({
      _id: invitation.roleId,
      organizationId: invitation.organizationId,
      deletedAt: null,
    }).lean(),
  ]);

  if (!org || !role) {
    throw new NotFoundError("Invited organization or role no longer exists");
  }

  return {
    organizationId: String(org._id),
    organizationName: org.name,
    email: invitation.email,
    roleName: role.name,
    expiresAt: invitation.expiresAt.toISOString(),
    status: effectiveStatus,
  };
}

export async function acceptOrganizationInvitation(
  userId: string,
  rawToken: string
): Promise<{ organizationId: string; organizationName: string; roleName: string }> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    deletedAt: null,
    status: "active",
  });

  if (!user) {
    throw new NotFoundError("Active user account not found");
  }

  const tokenHash = hashOpaqueToken(rawToken.trim());
  const invitation = await InvitationModel.findOne({
    tokenHash,
    deletedAt: null,
  });

  if (!invitation) {
    throw new NotFoundError("Invitation token is invalid");
  }
  if (invitation.status !== "pending") {
    throw new ConflictError(`Invitation has already been ${invitation.status}`);
  }
  if (invitation.expiresAt <= new Date()) {
    invitation.status = "expired";
    await invitation.save();
    throw new ValidationError("Invitation link has expired");
  }

  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new ForbiddenError(
      `This invitation was issued to ${invitation.email}. Please sign in with that email address to accept it.`
    );
  }

  const [org, role] = await Promise.all([
    OrganizationModel.findOne({
      _id: invitation.organizationId,
      status: "active",
      deletedAt: null,
    }),
    RoleModel.findOne({
      _id: invitation.roleId,
      organizationId: invitation.organizationId,
      deletedAt: null,
    }),
  ]);

  if (!org || !role) {
    throw new NotFoundError("Target organization or role is no longer available");
  }

  await withTransaction(async (session) => {
    const existingMembership = await MembershipModel.findOne({
      organizationId: org._id,
      userId: user._id,
      deletedAt: null,
    }).session(session ?? null);

    if (existingMembership) {
      if (existingMembership.status === "suspended") {
        throw new ForbiddenError(
          "Your membership in this organization is suspended; contact an administrator"
        );
      }
      throw new ConflictError("You are already a member of this organization");
    }

    await MembershipModel.create(
      [
        {
          organizationId: org._id,
          userId: user._id,
          roleId: role._id,
          status: "active",
          joinedAt: new Date(),
          invitedBy: invitation.invitedBy,
          createdBy: user._id,
          updatedBy: user._id,
        },
      ],
      session ? { session } : undefined
    );

    invitation.status = "accepted";
    invitation.acceptedAt = new Date();
    invitation.acceptedBy = user._id;
    invitation.updatedBy = user._id;
    await invitation.save(session ? { session } : undefined);

    user.activeOrganizationId = org._id;
    user.updatedBy = user._id;
    await user.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: String(org._id),
      actorUserId: String(user._id),
      actorEmail: user.email,
      action: "invitation.accept",
      resourceType: "invitation",
      resourceId: String(invitation._id),
      metadata: { roleName: role.name },
      session,
    });
  });

  return {
    organizationId: String(org._id),
    organizationName: org.name,
    roleName: role.name,
  };
}
