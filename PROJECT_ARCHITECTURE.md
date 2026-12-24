# Project Architecture

## Architectural Style

AgriCore ERP uses a **Modular Monolithic Architecture** inside a single Next.js App Router application. Next.js handles both frontend rendering (Server and Client Components) and backend execution (Route Handlers, Auth.js callbacks, `proxy.ts` request protection, database access, and validation) without any separate Express or Django service.

## Directory Layout (Phase 1)

```text
src/
  proxy.ts                    # Next.js 16 route & API protection via Auth.js
  app/
    (auth)/                   # Public auth UI: /login, /register, /forgot-password, /reset-password
    (dashboard)/              # Authenticated ERP shell: /dashboard, /organizations/*, /settings/*, /profile
    invitations/accept/       # Invitation verification & acceptance flow
    api/
      auth/                   # Auth.js [...nextauth], register, forgot-password, reset-password
      organizations/          # List/create, current org settings, switch active org
      memberships/            # List, role update, suspend, reactivate, remove
      roles/                  # List, create, update permissions, delete custom roles
      invitations/            # List, create, preview, accept, revoke
      profile/                # Profile update & password change
      uploads/logo/           # Validated S3 / Cloudinary logo upload
      audit-logs/             # Tenant-scoped audit trail
      health/                 # System & MongoDB readiness probe
  modules/
    auth/
      models/                 # UserModel, AuditLogModel
      schemas/                # Register, login, forgot/reset password, profile Zod schemas
      services/               # auth.service.ts, audit.service.ts
      components/             # ProfileSettingsView
      utils/                  # scrypt password hashing & SHA-256 opaque token helpers
    organizations/
      models/                 # OrganizationModel, RoleModel, MembershipModel, InvitationModel
      schemas/                # Organization, role, membership, invitation Zod schemas
      services/               # organization.service, role.service, membership.service, invitation.service
      components/             # CreateOrganizationForm, OrganizationSelector, OrganizationSettingsView, MembersManagementView, RolesManagementView, InvitationsManagementView, AuditLogsView
  lib/
    auth/                     # Auth.js config/handlers, server-session resolver, granular permissions & tenant guards
    db/                       # Mongoose connection cache, transaction wrapper, base tenant schema factories
    storage/                  # Magic-byte image validator & S3/Cloudinary uploader
    validations/              # Shared Zod primitives
    utils/                    # Typed errors, API envelopes, pagination, formatting
  scripts/
    seed.ts                   # Idempotent multi-tenant development seed script
```

## Authentication & Server-Side Tenant Isolation

1. **Auth.js + `src/proxy.ts`**:
   - Uses Auth.js v5 Credentials provider with `scrypt` password hashing (`src/modules/auth/utils/crypto.ts`).
   - `src/proxy.ts` blocks unauthenticated requests to protected dashboard routes (redirecting to `/login`) and protected API routes (`401 UNAUTHORIZED`).
2. **Live Database Membership & Permission Resolution (`src/lib/auth/server-session.ts`)**:
   - Route Handlers and Server Components call `requireOrganizationContext(requiredPermission)`.
   - Rather than trusting stale JWT claims or client parameters, `resolveServerTenantContext()` loads the live `User`, active `Membership`, active `Organization`, and assigned `Role.permissions` directly from MongoDB.
   - Suspended users, suspended/removed memberships, or edited role permissions take effect immediately on the server.
3. **Permission-Based Authorization (Not Role-Name Checks)**:
   - Every operation asserts an explicit granular permission (`organization.manage`, `users.manage`, `roles.manage`, `invitations.manage`, `audit.view`, etc.) from `Role.permissions`.
   - Every single-document update/delete additionally asserts `assertRecordBelongsToTenant(record.organizationId, context.organizationId)` so cross-organization ID manipulation is rejected with `403 Forbidden`.
