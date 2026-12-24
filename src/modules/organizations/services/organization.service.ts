import { Types } from "mongoose";
import { cache } from "react";
import { INITIAL_ROLE_DEFINITIONS } from "@/lib/auth/permissions";
import { assertPermission, type TenantContext } from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import { deleteTenantAsset } from "@/lib/storage/upload.service";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { MembershipModel } from "../models/membership.model";
import {
  OrganizationModel,
  type OrganizationDocument,
} from "../models/organization.model";
import { RoleModel } from "../models/role.model";
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
} from "../schemas/organization.schema";

export interface OrganizationDTO {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  businessType: OrganizationDocument["businessType"];
  registrationNumber: string | null;
  taxId: string | null;
  description: string | null;
  contact: {
    email: string | null;
    phone: string | null;
    website: string | null;
  };
  address: {
    line1: string | null;
    line2: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string | null;
  };
  logo: {
    url: string | null;
    key: string | null;
    provider: "s3" | "cloudinary" | "external" | null;
  };
  preferences: OrganizationDocument["preferences"];
  status: OrganizationDocument["status"];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserOrganizationSummary {
  organizationId: string;
  name: string;
  slug: string;
  businessType: OrganizationDocument["businessType"];
  logoUrl: string | null;
  membershipId: string;
  membershipStatus: "active" | "suspended";
  roleId: string;
  roleName: string;
  permissions: string[];
  isActiveWorkspace: boolean;
  joinedAt: string;
}

function toOrganizationDTO(doc: OrganizationDocument): OrganizationDTO {
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    legalName: doc.legalName ?? null,
    businessType: doc.businessType,
    registrationNumber: doc.registrationNumber ?? null,
    taxId: doc.taxId ?? null,
    description: doc.description ?? null,
    contact: {
      email: doc.contact?.email ?? null,
      phone: doc.contact?.phone ?? null,
      website: doc.contact?.website ?? null,
    },
    address: {
      line1: doc.address?.line1 ?? null,
      line2: doc.address?.line2 ?? null,
      city: doc.address?.city ?? null,
      state: doc.address?.state ?? null,
      postalCode: doc.address?.postalCode ?? null,
      country: doc.address?.country ?? null,
    },
    logo: {
      url: doc.logo?.url ?? null,
      key: doc.logo?.key ?? null,
      provider: doc.logo?.provider ?? null,
    },
    preferences: {
      currency: doc.preferences?.currency ?? "USD",
      timezone: doc.preferences?.timezone ?? "UTC",
      areaUnit: doc.preferences?.areaUnit ?? "hectares",
      weightUnit: doc.preferences?.weightUnit ?? "kg",
      fiscalYearStartMonth: doc.preferences?.fiscalYearStartMonth ?? 1,
      dateFormat:
        (doc.preferences?.dateFormat as
          | "YYYY-MM-DD"
          | "MM/DD/YYYY"
          | "DD/MM/YYYY") ?? "YYYY-MM-DD",
      allowNegativeInventory: doc.preferences?.allowNegativeInventory ?? false,
    },
    status: doc.status,
    ownerId: String(doc.ownerId),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "organization";
}

async function resolveUniqueOrganizationSlug(
  desiredSlug: string
): Promise<string> {
  const existing = await OrganizationModel.findOne({
    slug: desiredSlug,
    deletedAt: null,
  }).lean();
  if (!existing) {
    return desiredSlug;
  }

  for (let i = 0; i < 5; i++) {
    const suffix = Math.random().toString(36).slice(2, 6);
    const candidate = `${desiredSlug}-${suffix}`.slice(0, 64);
    const collision = await OrganizationModel.findOne({
      slug: candidate,
      deletedAt: null,
    }).lean();
    if (!collision) {
      return candidate;
    }
  }

  throw new ConflictError("Organization slug is already in use");
}

/**
 * Creates a new organization, seeds all 9 initial RBAC roles, creates the
 * creator's Organization Owner membership, and sets it as their active workspace.
 */
export async function createOrganization(
  userId: string,
  input: CreateOrganizationInput
): Promise<OrganizationDTO> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    deletedAt: null,
    status: "active",
  });

  if (!user) {
    throw new NotFoundError("Active user account not found");
  }

  const baseSlug = input.slug ? input.slug.toLowerCase() : slugifyName(input.name);
  if (input.slug) {
    const slugTaken = await OrganizationModel.findOne({
      slug: baseSlug,
      deletedAt: null,
    }).lean();
    if (slugTaken) {
      throw new ConflictError(`Organization slug "${baseSlug}" is already taken`);
    }
  }
  const uniqueSlug = input.slug
    ? baseSlug
    : await resolveUniqueOrganizationSlug(baseSlug);

  const org = await withTransaction(async (session) => {
    const [createdOrg] = await OrganizationModel.create(
      [
        {
          name: input.name.trim(),
          slug: uniqueSlug,
          legalName: input.legalName?.trim() || null,
          businessType: input.businessType,
          registrationNumber: input.registrationNumber?.trim() || null,
          taxId: input.taxId?.trim() || null,
          description: input.description?.trim() || null,
          contact: {
            email: input.contact?.email?.trim().toLowerCase() || null,
            phone: input.contact?.phone?.trim() || null,
            website: input.contact?.website?.trim() || null,
          },
          address: {
            line1: input.address?.line1?.trim() || null,
            line2: input.address?.line2?.trim() || null,
            city: input.address?.city?.trim() || null,
            state: input.address?.state?.trim() || null,
            postalCode: input.address?.postalCode?.trim() || null,
            country: input.address?.country?.trim() || null,
          },
          logo: {
            url: input.logo?.url?.trim() || null,
            key: input.logo?.key?.trim() || null,
            provider: input.logo?.url
              ? input.logo?.provider ?? "external"
              : null,
          },
          preferences: input.preferences,
          status: "active",
          ownerId: user._id,
          createdBy: user._id,
          updatedBy: user._id,
        },
      ],
      session ? { session } : undefined
    );

    const rolePayloads = INITIAL_ROLE_DEFINITIONS.map((roleDef) => ({
      organizationId: createdOrg._id,
      name: roleDef.name,
      slug: roleDef.slug,
      description: roleDef.description,
      permissions: [...roleDef.permissions],
      isSystem: roleDef.isSystem,
      isOwnerRole: roleDef.isOwnerRole,
      createdBy: user._id,
      updatedBy: user._id,
    }));

    const createdRoles = await RoleModel.create(
      rolePayloads,
      session ? { session, ordered: true } : undefined
    );
    const ownerRole = createdRoles.find((role) => role.isOwnerRole);

    if (!ownerRole) {
      throw new Error("Failed to seed Organization Owner role");
    }

    await MembershipModel.create(
      [
        {
          organizationId: createdOrg._id,
          userId: user._id,
          roleId: ownerRole._id,
          status: "active",
          joinedAt: new Date(),
          createdBy: user._id,
          updatedBy: user._id,
        },
      ],
      session ? { session } : undefined
    );

    await UserModel.updateOne(
      { _id: user._id },
      { $set: { activeOrganizationId: createdOrg._id, updatedBy: user._id } },
      session ? { session } : undefined
    );

    await recordAuditLog({
      organizationId: String(createdOrg._id),
      actorUserId: String(user._id),
      actorEmail: user.email,
      action: "organization.create",
      resourceType: "organization",
      resourceId: String(createdOrg._id),
      metadata: { name: createdOrg.name, slug: createdOrg.slug },
      session,
    });

    return createdOrg;
  });

  return toOrganizationDTO(org);
}

async function listUserOrganizationsImpl(
  userId: string,
  activeOrganizationId?: string | null
): Promise<UserOrganizationSummary[]> {
  await connectToDatabase();

  const user =
    activeOrganizationId === undefined
      ? await UserModel.findOne({
          _id: new Types.ObjectId(userId),
          deletedAt: null,
        }).lean()
      : null;

  if (activeOrganizationId === undefined && !user) {
    return [];
  }

  const memberships = await MembershipModel.find({
    userId: new Types.ObjectId(userId),
    deletedAt: null,
  })
    .sort({ joinedAt: 1 })
    .lean();

  if (memberships.length === 0) {
    return [];
  }

  const orgIds = memberships.map((m) => m.organizationId);
  const roleIds = memberships.map((m) => m.roleId);

  const [organizations, roles] = await Promise.all([
    OrganizationModel.find({
      _id: { $in: orgIds },
      deletedAt: null,
      status: "active",
    }).lean(),
    RoleModel.find({
      _id: { $in: roleIds },
      deletedAt: null,
    }).lean(),
  ]);

  const orgMap = new Map(organizations.map((o) => [String(o._id), o]));
  const roleMap = new Map(roles.map((r) => [String(r._id), r]));
  const activeOrgId =
    activeOrganizationId === undefined
      ? user?.activeOrganizationId
        ? String(user.activeOrganizationId)
        : null
      : activeOrganizationId;

  const summaries: UserOrganizationSummary[] = [];

  for (const membership of memberships) {
    const org = orgMap.get(String(membership.organizationId));
    const role = roleMap.get(String(membership.roleId));
    if (!org || !role) continue;

    summaries.push({
      organizationId: String(org._id),
      name: org.name,
      slug: org.slug,
      businessType: org.businessType,
      logoUrl: org.logo?.url ?? null,
      membershipId: String(membership._id),
      membershipStatus: membership.status,
      roleId: String(role._id),
      roleName: role.name,
      permissions: [...role.permissions],
      isActiveWorkspace: activeOrgId === String(org._id),
      joinedAt: membership.joinedAt.toISOString(),
    });
  }

  return summaries;
}

export const listUserOrganizations = cache(listUserOrganizationsImpl);

export async function getActiveOrganizationDetails(
  context: TenantContext
): Promise<OrganizationDTO> {
  assertPermission(context.permissions, "organization.view");
  await connectToDatabase();

  const org = await OrganizationModel.findOne({
    _id: new Types.ObjectId(context.organizationId),
    deletedAt: null,
  });

  if (!org) {
    throw new NotFoundError("Organization not found");
  }

  return toOrganizationDTO(org);
}

export async function updateActiveOrganization(
  context: TenantContext,
  input: UpdateOrganizationInput
): Promise<OrganizationDTO> {
  assertPermission(context.permissions, "organization.manage");
  await connectToDatabase();

  const org = await OrganizationModel.findOne({
    _id: new Types.ObjectId(context.organizationId),
    deletedAt: null,
  });

  if (!org) {
    throw new NotFoundError("Organization not found");
  }

  if (input.slug && input.slug !== org.slug) {
    const slugConflict = await OrganizationModel.findOne({
      slug: input.slug,
      _id: { $ne: org._id },
      deletedAt: null,
    }).lean();
    if (slugConflict) {
      throw new ConflictError(`Organization slug "${input.slug}" is already taken`);
    }
    org.slug = input.slug;
  }

  org.name = input.name.trim();
  org.legalName = input.legalName?.trim() || null;
  org.businessType = input.businessType;
  org.registrationNumber = input.registrationNumber?.trim() || null;
  org.taxId = input.taxId?.trim() || null;
  org.description = input.description?.trim() || null;
  org.contact = {
    email: input.contact?.email?.trim().toLowerCase() || null,
    phone: input.contact?.phone?.trim() || null,
    website: input.contact?.website?.trim() || null,
  };
  org.address = {
    line1: input.address?.line1?.trim() || null,
    line2: input.address?.line2?.trim() || null,
    city: input.address?.city?.trim() || null,
    state: input.address?.state?.trim() || null,
    postalCode: input.address?.postalCode?.trim() || null,
    country: input.address?.country?.trim() || null,
  };
  const previousLogoKey = org.logo?.key ?? null;
  const previousLogoProvider = org.logo?.provider ?? null;
  const nextLogoKey = input.logo?.key?.trim() || null;

  org.logo = {
    url: input.logo?.url?.trim() || null,
    key: nextLogoKey,
    provider: input.logo?.url ? input.logo?.provider ?? "external" : null,
  };
  org.preferences = input.preferences;
  org.updatedBy = new Types.ObjectId(context.userId);

  await org.save();

  if (previousLogoKey && previousLogoKey !== nextLogoKey) {
    try {
      await deleteTenantAsset(
        context.organizationId,
        previousLogoKey,
        previousLogoProvider,
        "image"
      );
    } catch {
      // Remote storage cleanup is best-effort after DB update succeeds
    }
  }

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "organization.update",
    resourceType: "organization",
    resourceId: context.organizationId,
    metadata: { name: org.name, slug: org.slug },
  });

  return toOrganizationDTO(org);
}

export async function switchActiveOrganization(
  userId: string,
  targetOrganizationId: string
): Promise<UserOrganizationSummary> {
  await connectToDatabase();

  const membership = await MembershipModel.findOne({
    userId: new Types.ObjectId(userId),
    organizationId: new Types.ObjectId(targetOrganizationId),
    deletedAt: null,
  }).lean();

  if (!membership) {
    throw new ForbiddenError("You are not a member of the requested organization");
  }
  if (membership.status !== "active") {
    throw new ForbiddenError("Your membership in this organization is suspended");
  }

  const [org, role, user] = await Promise.all([
    OrganizationModel.findOne({
      _id: membership.organizationId,
      status: "active",
      deletedAt: null,
    }).lean(),
    RoleModel.findOne({
      _id: membership.roleId,
      organizationId: membership.organizationId,
      deletedAt: null,
    }).lean(),
    UserModel.findOne({
      _id: new Types.ObjectId(userId),
      status: "active",
      deletedAt: null,
    }),
  ]);

  if (!org || !role || !user) {
    throw new NotFoundError("Target organization or role is unavailable");
  }

  user.activeOrganizationId = org._id;
  user.updatedBy = user._id;
  await user.save();

  await recordAuditLog({
    organizationId: String(org._id),
    actorUserId: userId,
    actorEmail: user.email,
    action: "organization.switch",
    resourceType: "organization",
    resourceId: String(org._id),
  });

  return {
    organizationId: String(org._id),
    name: org.name,
    slug: org.slug,
    businessType: org.businessType,
    logoUrl: org.logo?.url ?? null,
    membershipId: String(membership._id),
    membershipStatus: membership.status,
    roleId: String(role._id),
    roleName: role.name,
    permissions: [...role.permissions],
    isActiveWorkspace: true,
    joinedAt: membership.joinedAt.toISOString(),
  };
}
