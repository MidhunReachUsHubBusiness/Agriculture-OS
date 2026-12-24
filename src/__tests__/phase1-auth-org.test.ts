import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { INITIAL_ROLE_DEFINITIONS, PERMISSIONS } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import { validateOrganizationLogoFile } from "@/lib/storage/upload.service";
import {
  ForbiddenError,
  ValidationError,
} from "@/lib/utils/errors";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from "@/modules/auth/utils/crypto";
import { UserModel } from "@/modules/auth/models/user.model";
import { InvitationModel } from "@/modules/organizations/models/invitation.model";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { OrganizationModel } from "@/modules/organizations/models/organization.model";
import { RoleModel } from "@/modules/organizations/models/role.model";
import {
  registerSchema,
  resetPasswordSchema,
} from "@/modules/auth/schemas/auth.schema";
import {
  acceptOrganizationInvitation,
  revokeOrganizationInvitation,
} from "@/modules/organizations/services/invitation.service";
import {
  removeMembership,
  suspendMembership,
  updateMembershipRole,
} from "@/modules/organizations/services/membership.service";
import { switchActiveOrganization } from "@/modules/organizations/services/organization.service";
import {
  deleteOrganizationRole,
  updateOrganizationRole,
} from "@/modules/organizations/services/role.service";

// Ensure server-only is mocked cleanly if transitively imported in Vitest node env
vi.mock("server-only", () => ({}));

describe("Phase 1 - Password Hashing, Tokens & Schemas", () => {
  it("hashes passwords with scrypt and verifies using constant-time comparison", async () => {
    const hash = await hashPassword("AgriSecure!2026");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(await verifyPassword("AgriSecure!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword!2026", hash)).toBe(false);
  });

  it("generates high-entropy opaque tokens whose SHA-256 hash matches", () => {
    const { rawToken, tokenHash } = generateOpaqueToken(32);
    expect(rawToken).toHaveLength(64);
    expect(hashOpaqueToken(rawToken)).toBe(tokenHash);
  });

  it("enforces password complexity on registration and reset schemas", () => {
    expect(
      registerSchema.safeParse({
        name: "Test User",
        email: "user@example.com",
        password: "weak",
      }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        token: "1234567890abcdef1234",
        password: "StrongPassword1",
        confirmPassword: "MismatchPassword1",
      }).success
    ).toBe(false);
  });
});

describe("Phase 1 - Initial 9 Roles & Granular Permissions", () => {
  it("seeds all 9 required agriculture roles with explicit dot-notation permissions", () => {
    const expectedRoleNames = [
      "Organization Owner",
      "Admin",
      "Farm Manager",
      "Agriculture Supervisor",
      "Field Worker",
      "Inventory Manager",
      "Accountant",
      "Sales Manager",
      "Warehouse Manager",
    ];

    expect(INITIAL_ROLE_DEFINITIONS.map((r) => r.name)).toEqual(
      expectedRoleNames
    );

    const ownerRole = INITIAL_ROLE_DEFINITIONS.find(
      (r) => r.name === "Organization Owner"
    );
    expect(ownerRole?.isOwnerRole).toBe(true);
    expect(ownerRole?.permissions).toHaveLength(PERMISSIONS.length);

    const fieldWorker = INITIAL_ROLE_DEFINITIONS.find(
      (r) => r.name === "Field Worker"
    );
    expect(fieldWorker?.permissions).toContain("farms.view");
    expect(fieldWorker?.permissions).not.toContain("farms.delete");
    expect(fieldWorker?.permissions).not.toContain("finance.manage");
  });
});

describe("Phase 1 - File Upload Magic-Byte Validation", () => {
  it("accepts valid PNG/JPEG magic bytes and rejects spoofed image uploads", () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const validated = validateOrganizationLogoFile(validPng, "image/png");
    expect(validated.extension).toBe("png");

    const spoofedPng = Buffer.from("<?php echo 'hack'; ?>", "utf8");
    expect(() =>
      validateOrganizationLogoFile(spoofedPng, "image/png")
    ).toThrow(ValidationError);

    const oversized = Buffer.alloc(3 * 1024 * 1024, 0xff);
    expect(() =>
      validateOrganizationLogoFile(oversized, "image/jpeg")
    ).toThrow(ValidationError);
  });
});

describe("Phase 1 - Server-Side Cross-Organization Isolation & Security", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const orgAId = new Types.ObjectId().toString();
  const orgBId = new Types.ObjectId().toString();
  const userAId = new Types.ObjectId().toString();
  const roleAId = new Types.ObjectId().toString();

  const orgAContext: TenantContext = {
    userId: userAId,
    organizationId: orgAId,
    roleId: roleAId,
    roleName: "Organization Owner",
    permissions: [...PERMISSIONS],
  };

  it("blocks switching to an organization where the user lacks an active membership", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(MembershipModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    await expect(switchActiveOrganization(userAId, orgBId)).rejects.toThrow(
      ForbiddenError
    );
  });

  it("blocks switching to an organization where membership is suspended", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(MembershipModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: new Types.ObjectId(),
        organizationId: new Types.ObjectId(orgBId),
        userId: new Types.ObjectId(userAId),
        status: "suspended",
      }),
    } as never);

    await expect(switchActiveOrganization(userAId, orgBId)).rejects.toThrow(
      ForbiddenError
    );
  });

  it("blocks modifying a role or assigning a role belonging to another organization", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    // Role in Org B targeted by Org A owner
    vi.spyOn(RoleModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      name: "Admin",
      isSystem: false,
      isOwnerRole: false,
    } as never);

    await expect(
      updateOrganizationRole(orgAContext, new Types.ObjectId().toString(), {
        name: "Hijacked",
        permissions: ["farms.view"],
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteOrganizationRole(orgAContext, new Types.ObjectId().toString())
    ).rejects.toThrow(ForbiddenError);

    // Assigning Org B's role to an Org A member must also fail cross-tenant check
    vi.spyOn(MembershipModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgAId),
      userId: new Types.ObjectId(),
      roleId: new Types.ObjectId(),
    } as never);

    await expect(
      updateMembershipRole(
        orgAContext,
        new Types.ObjectId().toString(),
        new Types.ObjectId().toString()
      )
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks suspending, removing, or revoking memberships/invitations across organizations", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const orgBMembership = {
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      userId: new Types.ObjectId(),
      roleId: new Types.ObjectId(),
      status: "active",
    };

    vi.spyOn(MembershipModel, "findOne").mockResolvedValue(orgBMembership as never);
    await expect(
      suspendMembership(orgAContext, String(orgBMembership._id))
    ).rejects.toThrow(ForbiddenError);
    await expect(
      removeMembership(orgAContext, String(orgBMembership._id))
    ).rejects.toThrow(ForbiddenError);

    const orgBInvite = {
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      status: "pending",
      email: "victim@orgb.com",
    };
    vi.spyOn(InvitationModel, "findOne").mockResolvedValue(orgBInvite as never);
    await expect(
      revokeOrganizationInvitation(orgAContext, String(orgBInvite._id))
    ).rejects.toThrow(ForbiddenError);
  });

  it("prevents invitation hijacking when authenticated user email does not match invitee email", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(UserModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(userAId),
      email: "attacker@example.com",
      status: "active",
    } as never);
    vi.spyOn(InvitationModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      email: "invited-colleague@example.com",
      status: "pending",
      expiresAt: new Date(Date.now() + 60_000),
    } as never);

    await expect(
      acceptOrganizationInvitation(userAId, "raw-invitation-token-123456")
    ).rejects.toThrow(ForbiddenError);
  });

  it("enforces permission checks strictly instead of trusting role names", async () => {
    const customRestrictedContext: TenantContext = {
      userId: userAId,
      organizationId: orgAId,
      roleId: roleAId,
      roleName: "Organization Owner", // Even if label says Owner, permissions govern!
      permissions: ["organization.view"],
    };

    await expect(
      suspendMembership(customRestrictedContext, new Types.ObjectId().toString())
    ).rejects.toThrow(ForbiddenError);

    // Ensure OrganizationModel reference stays cleanly typed
    expect(OrganizationModel.modelName).toBe("Organization");
  });
});
