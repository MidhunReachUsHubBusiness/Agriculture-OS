import "server-only";
import { cache } from "react";
import { Types } from "mongoose";
import { auth } from "./auth";
import type { AuthSessionUser, Permission } from "./types";
import { assertPermission } from "./permissions";
import { buildTenantContext, type TenantContext } from "./tenant-context";
import { connectToDatabase } from "@/lib/db";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { RoleModel } from "@/modules/organizations/models/role.model";

/**
 * Retrieves the currently authenticated user's identity from Auth.js and
 * validates that their account remains active in MongoDB.
 */
export async function requireAuthenticatedUser(): Promise<{
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  activeOrganizationId: string | null;
}> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  await connectToDatabase();
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(session.user.id),
    deletedAt: null,
  }).lean();

  if (!user) {
    throw new UnauthorizedError("Authenticated account no longer exists");
  }
  if (user.status !== "active") {
    throw new ForbiddenError("Your user account is suspended");
  }

  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    activeOrganizationId: user.activeOrganizationId
      ? String(user.activeOrganizationId)
      : session.user.activeOrganizationId ?? null,
  };
}

/**
 * Resolves live database membership, organization, and role permissions on the server.
 * Prevents privilege escalation via stale JWT claims, suspended memberships,
 * or client-side organizationId tampering.
 */
export async function resolveServerTenantContext(options: {
  userId: string;
  requestedOrganizationId?: string | null;
  requiredPermission?: Permission;
}): Promise<{
  sessionUser: AuthSessionUser;
  context: TenantContext;
}> {
  await connectToDatabase();

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(options.userId),
    deletedAt: null,
  }).lean();

  if (!user) {
    throw new UnauthorizedError("User account not found");
  }
  if (user.status !== "active") {
    throw new ForbiddenError("User account is suspended");
  }

  const targetOrganizationId =
    options.requestedOrganizationId ??
    (user.activeOrganizationId ? String(user.activeOrganizationId) : null);

  if (!targetOrganizationId) {
    throw new ForbiddenError(
      "No active organization selected. Create or select an organization first."
    );
  }

  if (!Types.ObjectId.isValid(targetOrganizationId)) {
    throw new ForbiddenError("Invalid organization scope");
  }

  const membership = await MembershipModel.findOne({
    userId: user._id,
    organizationId: new Types.ObjectId(targetOrganizationId),
    deletedAt: null,
  }).lean();

  if (!membership) {
    throw new ForbiddenError(
      "Access denied: you are not a member of this organization"
    );
  }

  if (membership.status !== "active") {
    throw new ForbiddenError(
      "Access denied: your membership in this organization is suspended"
    );
  }

  const [organization, role] = await Promise.all([
    OrganizationModel.findOne({
      _id: membership.organizationId,
      deletedAt: null,
      status: "active",
    }).lean(),
    RoleModel.findOne({
      _id: membership.roleId,
      organizationId: membership.organizationId,
      deletedAt: null,
    }).lean(),
  ]);

  if (!organization) {
    throw new ForbiddenError("Active organization not found");
  }
  if (!role) {
    throw new ForbiddenError("Assigned organization role not found");
  }

  const permissions = [...(role.permissions ?? [])];
  if (options.requiredPermission) {
    assertPermission(permissions, options.requiredPermission);
  }

  const sessionUser: AuthSessionUser = {
    id: String(user._id),
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    activeOrganizationId: String(organization._id),
    activeOrganizationName: organization.name,
    activeRoleId: String(role._id),
    activeRoleName: role.name,
    permissions,
  };

  return {
    sessionUser,
    context: buildTenantContext(sessionUser, options.requiredPermission),
  };
}

/**
 * Primary server-side guard for Route Handlers, Server Components, and Actions.
 */
export async function requireOrganizationContext(
  requiredPermission?: Permission,
  requestedOrganizationId?: string | null
): Promise<TenantContext> {
  const user = await requireAuthenticatedUser();
  const { context } = await resolveServerTenantContext({
    userId: user.id,
    requestedOrganizationId: requestedOrganizationId ?? user.activeOrganizationId,
    requiredPermission,
  });
  return context;
}

/**
 * Non-throwing helper for Server Components to inspect current session + live DB permissions.
 */
async function getOptionalServerSessionImpl(): Promise<AuthSessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  try {
    const user = await requireAuthenticatedUser();
    if (!user.activeOrganizationId) {
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        activeOrganizationId: null,
        activeOrganizationName: null,
        activeRoleId: null,
        activeRoleName: null,
        permissions: [],
      };
    }

    const { sessionUser } = await resolveServerTenantContext({
      userId: user.id,
      requestedOrganizationId: user.activeOrganizationId,
    });
    return sessionUser;
  } catch {
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      avatarUrl: session.user.avatarUrl ?? null,
      activeOrganizationId: null,
      activeOrganizationName: null,
      activeRoleId: null,
      activeRoleName: null,
      permissions: [],
    };
  }
}

export const getOptionalServerSession = cache(getOptionalServerSessionImpl);
