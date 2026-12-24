# Changelog

All notable changes to the Agriculture ERP Management System are documented in this file.

## [0.2.0] - 2026-12-24 — Phase 1: Authentication & Organization Management

### Added
- **Database Models**: Implemented `UserModel`, `OrganizationModel`, `RoleModel`, `MembershipModel`, `InvitationModel`, and `AuditLogModel` with strict `organizationId` isolation and compound indexes.
- **Authentication & Security**: Wired Auth.js v5 Credentials provider (`src/lib/auth/auth.ts`, `auth.config.ts`), `scrypt` password hashing, SHA-256 opaque reset/invitation token generation (`src/modules/auth/utils/crypto.ts`), Next.js 16 `src/proxy.ts` route/API protection, and server-side live membership/permission resolution (`src/lib/auth/server-session.ts`).
- **Granular RBAC**: Implemented 33 dot-notation permissions (`farms.view`, `farms.create`, `inventory.manage`, `users.manage`, etc.) and automated seeding of all 9 initial roles (`Organization Owner`, `Admin`, `Farm Manager`, `Agriculture Supervisor`, `Field Worker`, `Inventory Manager`, `Accountant`, `Sales Manager`, `Warehouse Manager`) on organization creation.
- **Organization, Membership, Role & Invitation Workflows**: Implemented full backend services and API routes for registration, login/logout, forgot/reset password, profile & password updates, organization creation/settings/switching, S3/Cloudinary validated logo uploads (`/api/uploads/logo`), member role updates/suspension/reactivation/removal, custom role CRUD, invitation create/preview/accept/revoke, and tenant audit logs.
- **UI Pages & Shell**: Added `/login`, `/register`, `/forgot-password`, `/reset-password`, `/invitations/accept`, `/organizations/new`, `/organizations/select`, `/settings/organization`, `/settings/users`, `/settings/roles`, `/settings/invitations`, `/settings/audit-logs`, `/profile`, and upgraded `AppSidebar` / `AppNavbar` with multi-org switcher and permission-gated navigation.
- **Seed & Tests**: Added idempotent `src/scripts/seed.ts` (`npm run seed`) and `src/__tests__/phase1-auth-org.test.ts` verifying password hashing, initial role permissions, upload magic bytes, and cross-organization isolation.

## [0.1.0] - 2026-12-24 — Phase 0: Project Foundation & Architecture

### Added
- Initialized Next.js `16.5.3` App Router, TypeScript, Tailwind CSS v4, `shadcn/ui`, Mongoose foundation, Zod env/input validation, UI shell, initial pages, `/api/health`, Vitest suite, and foundational documentation.
