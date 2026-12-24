# Database Schema & Mongoose Conventions

## Connection & Transaction Conventions

Implemented in `src/lib/db/connection.ts` and `src/lib/db/base-schema.ts`:
- `connectToDatabase()` maintains a serverless-safe cached Mongoose connection.
- `withTransaction(work)` wraps multi-document workflows (organization creation + 9 default roles + owner membership; invitation acceptance + membership activation + active organization update) in a Mongoose transaction on replica sets / MongoDB Atlas.
- Tenant-owned collections use `createTenantSchema()` enforcing immutable indexed `organizationId`, `timestamps: true`, `createdBy`/`updatedBy`/`deletedAt`, and leading `organizationId` compound indexes.

---

## Phase 1 Collections

### 1. `users` (`UserModel` — `src/modules/auth/models/user.model.ts`)
- **Fields**: `name`, `email` (lowercase), `passwordHash` (`select: false`), `phone`, `jobTitle`, `avatarUrl`, `status` (`active | suspended`), `activeOrganizationId` (ref `Organization`), `passwordResetTokenHash` (`select: false`), `passwordResetExpiresAt` (`select: false`), `lastLoginAt`, `emailVerifiedAt`, plus audit/timestamp fields.
- **Indexes**:
  - Unique partial index `{ email: 1 }` where `{ deletedAt: null }`
  - Sparse index `{ passwordResetTokenHash: 1 }`

### 2. `organizations` (`OrganizationModel` — `src/modules/organizations/models/organization.model.ts`)
- **Fields**: `name`, `slug`, `legalName`, `businessType`, `registrationNumber`, `taxId`, `description`, `contact` (`email`, `phone`, `website`), `address` (`line1`, `line2`, `city`, `state`, `postalCode`, `country`), `logo` (`url`, `key`, `provider`), `preferences` (`currency`, `timezone`, `areaUnit`, `weightUnit`, `fiscalYearStartMonth`, `dateFormat`), `status` (`active | archived`), `ownerId` (ref `User`).
- **Indexes**:
  - Unique partial index `{ slug: 1 }` where `{ deletedAt: null }`
  - `{ ownerId: 1, status: 1 }`

### 3. `roles` (`RoleModel` — `src/modules/organizations/models/role.model.ts`)
- **Tenant-Scoped**: `organizationId` (required, immutable, indexed).
- **Fields**: `name`, `slug`, `description`, `permissions` (`Permission[]`), `isSystem`, `isOwnerRole`.
- **Seeded Initial Roles per Organization**:
  `Organization Owner`, `Admin`, `Farm Manager`, `Agriculture Supervisor`, `Field Worker`, `Inventory Manager`, `Accountant`, `Sales Manager`, `Warehouse Manager`.
- **Indexes**:
  - `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, deletedAt: 1 }`
  - Unique partial `{ organizationId: 1, slug: 1 }` and `{ organizationId: 1, name: 1 }` where `{ deletedAt: null }`.

### 4. `memberships` (`MembershipModel` — `src/modules/organizations/models/membership.model.ts`)
- **Tenant-Scoped**: `organizationId` (required, immutable, indexed).
- **Fields**: `userId` (ref `User`), `roleId` (ref `Role`), `status` (`active | suspended`), `joinedAt`, `suspendedAt`, `suspendedReason`, `invitedBy`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, userId: 1 }` where `{ deletedAt: null }`
  - `{ userId: 1, status: 1, deletedAt: 1 }`

### 5. `invitations` (`InvitationModel` — `src/modules/organizations/models/invitation.model.ts`)
- **Tenant-Scoped**: `organizationId` (required, immutable, indexed).
- **Fields**: `email`, `roleId` (ref `Role`), `invitedBy` (ref `User`), `tokenHash` (`select: false`, SHA-256 hash), `status` (`pending | accepted | revoked | expired`), `expiresAt`, `acceptedAt`, `acceptedBy`.
- **Indexes**:
  - Unique `{ tokenHash: 1 }`
  - `{ organizationId: 1, email: 1, status: 1 }`

### 6. `auditlogs` (`AuditLogModel` — `src/modules/auth/models/audit-log.model.ts`)
- **Fields**: `organizationId` (nullable for user-level auth events), `actorUserId`, `actorEmail`, `action`, `resourceType`, `resourceId`, `metadata`, `ipAddress`, `userAgent`.
- **Indexes**:
  - `{ organizationId: 1, createdAt: -1 }`
  - `{ actorUserId: 1, createdAt: -1 }`
  - `{ organizationId: 1, action: 1, createdAt: -1 }`
