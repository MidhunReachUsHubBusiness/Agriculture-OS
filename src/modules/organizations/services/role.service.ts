import { Types } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import type { Permission } from "@/lib/auth/types";
import { connectToDatabase } from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/utils/errors";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { MembershipModel } from "../models/membership.model";
import { RoleModel, type RoleDocument } from "../models/role.model";
import type { RolePayloadInput } from "../schemas/organization.schema";

export interface RoleDTO {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  permissions: Permission[];
  isSystem: boolean;
  isOwnerRole: boolean;
  memberCount: number;
  createdAt: string;
}

function slugifyRoleName(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "custom-role"
  );
}

function toRoleDTO(doc: RoleDocument, memberCount = 0): RoleDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    name: doc.name,
    slug: doc.slug,
    description: doc.description ?? null,
    permissions: [...doc.permissions],
    isSystem: doc.isSystem,
    isOwnerRole: doc.isOwnerRole,
    memberCount,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listOrganizationRoles(
  context: TenantContext
): Promise<RoleDTO[]> {
  assertPermission(context.permissions, "roles.view");
  await connectToDatabase();

  const [roles, counts] = await Promise.all([
    RoleModel.find(withTenantFilter(context.organizationId))
      .sort({ isOwnerRole: -1, isSystem: -1, name: 1 })
      .lean(),
    MembershipModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      {
        $match: {
          organizationId: new Types.ObjectId(context.organizationId),
          deletedAt: null,
        },
      },
      { $group: { _id: "$roleId", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return roles.map((role) =>
    toRoleDTO(role as RoleDocument, countMap.get(String(role._id)) ?? 0)
  );
}

export async function createOrganizationRole(
  context: TenantContext,
  input: RolePayloadInput
): Promise<RoleDTO> {
  assertPermission(context.permissions, "roles.manage");
  await connectToDatabase();

  const slug = slugifyRoleName(input.name);
  const existing = await RoleModel.findOne(
    withTenantFilter(context.organizationId, {
      $or: [{ slug }, { name: input.name.trim() }],
    })
  ).lean();

  if (existing) {
    throw new ConflictError(`A role named "${input.name.trim()}" already exists`);
  }

  const created = await RoleModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    slug,
    description: input.description?.trim() || null,
    permissions: Array.from(new Set(input.permissions)),
    isSystem: false,
    isOwnerRole: false,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "role.create",
    resourceType: "role",
    resourceId: String(created._id),
    metadata: { name: created.name, permissionCount: created.permissions.length },
  });

  return toRoleDTO(created, 0);
}

export async function updateOrganizationRole(
  context: TenantContext,
  roleId: string,
  input: RolePayloadInput
): Promise<RoleDTO> {
  assertPermission(context.permissions, "roles.manage");
  await connectToDatabase();

  const role = await RoleModel.findOne({
    _id: new Types.ObjectId(roleId),
    deletedAt: null,
  });

  if (!role) {
    throw new NotFoundError("Role not found");
  }
  assertRecordBelongsToTenant(role.organizationId, context.organizationId);

  const uniquePermissions = Array.from(new Set(input.permissions));
  if (role.isOwnerRole) {
    const protectedCore: Permission[] = [
      "organization.view",
      "organization.manage",
      "users.view",
      "users.manage",
      "roles.view",
      "roles.manage",
    ];
    for (const perm of protectedCore) {
      if (!uniquePermissions.includes(perm)) {
        uniquePermissions.push(perm);
      }
    }
  }

  if (!role.isSystem) {
    const nextName = input.name.trim();
    const conflict = await RoleModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: role._id },
        name: nextName,
      })
    ).lean();
    if (conflict) {
      throw new ConflictError(`Role "${nextName}" already exists`);
    }
    role.name = nextName;
    role.slug = slugifyRoleName(nextName);
  }

  role.description = input.description?.trim() || null;
  role.permissions = uniquePermissions;
  role.updatedBy = new Types.ObjectId(context.userId);
  await role.save();

  const memberCount = await MembershipModel.countDocuments(
    withTenantFilter(context.organizationId, { roleId: role._id })
  );

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "role.update",
    resourceType: "role",
    resourceId: String(role._id),
    metadata: { name: role.name, permissions: role.permissions },
  });

  return toRoleDTO(role, memberCount);
}

export async function deleteOrganizationRole(
  context: TenantContext,
  roleId: string
): Promise<void> {
  assertPermission(context.permissions, "roles.manage");
  await connectToDatabase();

  const role = await RoleModel.findOne({
    _id: new Types.ObjectId(roleId),
    deletedAt: null,
  });

  if (!role) {
    throw new NotFoundError("Role not found");
  }
  assertRecordBelongsToTenant(role.organizationId, context.organizationId);

  if (role.isSystem || role.isOwnerRole) {
    throw new ForbiddenError("Built-in system roles cannot be deleted");
  }

  const assignedCount = await MembershipModel.countDocuments(
    withTenantFilter(context.organizationId, { roleId: role._id })
  );
  if (assignedCount > 0) {
    throw new ConflictError(
      "Reassign members from this role before deleting it"
    );
  }

  role.deletedAt = new Date();
  role.updatedBy = new Types.ObjectId(context.userId);
  await role.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "role.delete",
    resourceType: "role",
    resourceId: String(role._id),
    metadata: { name: role.name },
  });
}
