import { Types } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { MembershipModel, type MembershipStatus } from "../models/membership.model";
import { RoleModel } from "../models/role.model";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface OrganizationMemberDTO {
  id: string;
  organizationId: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  roleId: string;
  roleName: string;
  isOwnerRole: boolean;
  status: MembershipStatus;
  suspendedReason: string | null;
  joinedAt: string;
  suspendedAt: string | null;
}

async function ensureNotLastActiveOwner(
  organizationId: string,
  targetMembershipId: string,
  targetRoleIsOwner: boolean
): Promise<void> {
  if (!targetRoleIsOwner) return;

  const ownerRoles = await RoleModel.find(
    withTenantFilter(organizationId, { isOwnerRole: true })
  )
    .select("_id")
    .lean();

  const ownerRoleIds = ownerRoles.map((r) => r._id);
  const otherActiveOwners = await MembershipModel.countDocuments(
    withTenantFilter(organizationId, {
      _id: { $ne: new Types.ObjectId(targetMembershipId) },
      roleId: { $in: ownerRoleIds },
      status: "active" as const,
    })
  );

  if (otherActiveOwners === 0) {
    throw new ConflictError(
      "An organization must retain at least one active Organization Owner"
    );
  }
}

export async function listOrganizationMembers(
  context: TenantContext,
  params: Partial<PaginationParams> = {}
): Promise<PaginatedResult<OrganizationMemberDTO>> {
  assertPermission(context.permissions, "users.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["joinedAt", "createdAt"]);
  const baseFilter = withTenantFilter(context.organizationId);

  const memberships = await MembershipModel.find(baseFilter)
    .sort(normalized.sortRecord)
    .lean();

  const userIds = memberships.map((m) => m.userId);
  const roleIds = memberships.map((m) => m.roleId);

  const [users, roles] = await Promise.all([
    UserModel.find({ _id: { $in: userIds }, deletedAt: null }).lean(),
    RoleModel.find({
      _id: { $in: roleIds },
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    }).lean(),
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const roleMap = new Map(roles.map((r) => [String(r._id), r]));

  const search = params.search?.trim().toLowerCase() ?? "";
  const combined: OrganizationMemberDTO[] = [];

  for (const m of memberships) {
    const user = userMap.get(String(m.userId));
    const role = roleMap.get(String(m.roleId));
    if (!user || !role) continue;

    if (
      search &&
      !user.name.toLowerCase().includes(search) &&
      !user.email.toLowerCase().includes(search) &&
      !role.name.toLowerCase().includes(search)
    ) {
      continue;
    }

    combined.push({
      id: String(m._id),
      organizationId: String(m.organizationId),
      userId: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone ?? null,
      jobTitle: user.jobTitle ?? null,
      roleId: String(role._id),
      roleName: role.name,
      isOwnerRole: role.isOwnerRole,
      status: m.status,
      suspendedReason: m.suspendedReason ?? null,
      joinedAt: m.joinedAt.toISOString(),
      suspendedAt: m.suspendedAt ? m.suspendedAt.toISOString() : null,
    });
  }

  const paged = combined.slice(
    normalized.skip,
    normalized.skip + normalized.limit
  );

  return {
    items: paged,
    meta: buildPaginationMeta(normalized.page, normalized.limit, combined.length),
  };
}

export async function updateMembershipRole(
  context: TenantContext,
  membershipId: string,
  newRoleId: string
): Promise<OrganizationMemberDTO> {
  assertPermission(context.permissions, "users.manage");
  await connectToDatabase();

  const [membership, targetRole] = await Promise.all([
    MembershipModel.findOne({
      _id: new Types.ObjectId(membershipId),
      deletedAt: null,
    }),
    RoleModel.findOne({
      _id: new Types.ObjectId(newRoleId),
      deletedAt: null,
    }),
  ]);

  if (!membership) {
    throw new NotFoundError("Membership record not found");
  }
  assertRecordBelongsToTenant(membership.organizationId, context.organizationId);

  if (!targetRole) {
    throw new NotFoundError("Target role not found");
  }
  assertRecordBelongsToTenant(targetRole.organizationId, context.organizationId);

  const currentRole = await RoleModel.findOne({
    _id: membership.roleId,
    deletedAt: null,
  }).lean();

  if (currentRole?.isOwnerRole && !targetRole.isOwnerRole) {
    await ensureNotLastActiveOwner(
      context.organizationId,
      String(membership._id),
      true
    );
  }

  membership.roleId = targetRole._id;
  membership.updatedBy = new Types.ObjectId(context.userId);
  await membership.save();

  const user = await UserModel.findOne({ _id: membership.userId }).lean();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "membership.role_update",
    resourceType: "membership",
    resourceId: String(membership._id),
    metadata: {
      targetUserId: String(membership.userId),
      newRoleId: String(targetRole._id),
      newRoleName: targetRole.name,
    },
  });

  return {
    id: String(membership._id),
    organizationId: String(membership.organizationId),
    userId: String(membership.userId),
    name: user?.name ?? "Member",
    email: user?.email ?? "",
    phone: user?.phone ?? null,
    jobTitle: user?.jobTitle ?? null,
    roleId: String(targetRole._id),
    roleName: targetRole.name,
    isOwnerRole: targetRole.isOwnerRole,
    status: membership.status,
    suspendedReason: membership.suspendedReason ?? null,
    joinedAt: membership.joinedAt.toISOString(),
    suspendedAt: membership.suspendedAt
      ? membership.suspendedAt.toISOString()
      : null,
  };
}

export async function suspendMembership(
  context: TenantContext,
  membershipId: string,
  reason?: string | null
): Promise<void> {
  assertPermission(context.permissions, "users.manage");
  await connectToDatabase();

  const membership = await MembershipModel.findOne({
    _id: new Types.ObjectId(membershipId),
    deletedAt: null,
  });

  if (!membership) {
    throw new NotFoundError("Membership record not found");
  }
  assertRecordBelongsToTenant(membership.organizationId, context.organizationId);

  if (String(membership.userId) === context.userId) {
    throw new ForbiddenError("You cannot suspend your own active membership");
  }

  const currentRole = await RoleModel.findOne({
    _id: membership.roleId,
    deletedAt: null,
  }).lean();
  await ensureNotLastActiveOwner(
    context.organizationId,
    String(membership._id),
    Boolean(currentRole?.isOwnerRole)
  );

  membership.status = "suspended";
  membership.suspendedAt = new Date();
  membership.suspendedReason = reason?.trim() || null;
  membership.updatedBy = new Types.ObjectId(context.userId);
  await membership.save();

  await UserModel.updateOne(
    {
      _id: membership.userId,
      activeOrganizationId: new Types.ObjectId(context.organizationId),
    },
    { $set: { activeOrganizationId: null } }
  );

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "membership.suspend",
    resourceType: "membership",
    resourceId: String(membership._id),
    metadata: {
      targetUserId: String(membership.userId),
      reason: membership.suspendedReason,
    },
  });
}

export async function reactivateMembership(
  context: TenantContext,
  membershipId: string
): Promise<void> {
  assertPermission(context.permissions, "users.manage");
  await connectToDatabase();

  const membership = await MembershipModel.findOne({
    _id: new Types.ObjectId(membershipId),
    deletedAt: null,
  });

  if (!membership) {
    throw new NotFoundError("Membership record not found");
  }
  assertRecordBelongsToTenant(membership.organizationId, context.organizationId);

  membership.status = "active";
  membership.suspendedAt = null;
  membership.suspendedReason = null;
  membership.updatedBy = new Types.ObjectId(context.userId);
  await membership.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "membership.reactivate",
    resourceType: "membership",
    resourceId: String(membership._id),
    metadata: { targetUserId: String(membership.userId) },
  });
}

export async function removeMembership(
  context: TenantContext,
  membershipId: string
): Promise<void> {
  assertPermission(context.permissions, "users.manage");
  await connectToDatabase();

  const membership = await MembershipModel.findOne({
    _id: new Types.ObjectId(membershipId),
    deletedAt: null,
  });

  if (!membership) {
    throw new NotFoundError("Membership record not found");
  }
  assertRecordBelongsToTenant(membership.organizationId, context.organizationId);

  if (String(membership.userId) === context.userId) {
    throw new ForbiddenError("You cannot remove your own membership");
  }

  const currentRole = await RoleModel.findOne({
    _id: membership.roleId,
    deletedAt: null,
  }).lean();
  await ensureNotLastActiveOwner(
    context.organizationId,
    String(membership._id),
    Boolean(currentRole?.isOwnerRole)
  );

  membership.deletedAt = new Date();
  membership.updatedBy = new Types.ObjectId(context.userId);
  await membership.save();

  await UserModel.updateOne(
    {
      _id: membership.userId,
      activeOrganizationId: new Types.ObjectId(context.organizationId),
    },
    { $set: { activeOrganizationId: null } }
  );

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "membership.remove",
    resourceType: "membership",
    resourceId: String(membership._id),
    metadata: { targetUserId: String(membership.userId) },
  });
}
