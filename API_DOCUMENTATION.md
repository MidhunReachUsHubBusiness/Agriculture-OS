# API Documentation

All Next.js App Router API routes return the standardized envelope `{ success, data, error, meta? }` (`src/lib/utils/api-response.ts`).

---

## Health & Diagnostics

- **`GET /api/health`** — Public runtime and MongoDB connectivity check (`200 OK` or `503` if configured DB fails).

---

## Authentication & User Profile

| Method & Path | Auth / Permission | Purpose |
| :--- | :--- | :--- |
| `POST /api/auth/[...nextauth]` / `GET` | Public | Auth.js Credentials login, logout, and session endpoints |
| `POST /api/auth/register` | Public | Register a new user account with scrypt password hashing |
| `POST /api/auth/forgot-password` | Public | Issue 1-hour SHA-256 hashed password reset token (non-enumerating) |
| `POST /api/auth/reset-password` | Public | Reset password using valid unexpired token |
| `GET /api/profile` | Authenticated | Fetch authenticated user's profile |
| `PATCH /api/profile` | Authenticated | Update name, phone, job title, and avatar URL |
| `POST /api/profile/password` | Authenticated | Verify current password and update to a new password |

---

## Organizations & Workspace Switching

| Method & Path | Auth / Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/organizations` | Authenticated | List all organizations and memberships for current user |
| `POST /api/organizations` | Authenticated | Create an organization, seed 9 initial roles, assign Owner membership |
| `GET /api/organizations/current` | `organization.view` | Retrieve active organization profile, address, logo, and preferences |
| `PATCH /api/organizations/current` | `organization.manage` | Update active organization profile, contact, address, logo, preferences |
| `POST /api/organizations/switch` | Active Membership | Switch active organization workspace (blocks non-members/suspended) |
| `POST /api/uploads/logo` | `organization.manage` | Validate magic bytes (PNG/JPEG/WEBP <= 2 MB) & upload to S3 or Cloudinary |

---

## Memberships, Roles, Invitations & Audit Logs

| Method & Path | Auth / Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/memberships` | `users.view` | Paginated member listing scoped to active organization |
| `PATCH /api/memberships/[id]` | `users.manage` | Assign a role within the same organization (protects last owner) |
| `POST /api/memberships/[id]/suspend` | `users.manage` | Suspend member access within active organization |
| `POST /api/memberships/[id]/reactivate` | `users.manage` | Reactivate suspended membership |
| `DELETE /api/memberships/[id]` | `users.manage` | Soft-remove membership (blocks self-removal & last owner) |
| `GET /api/roles` | `roles.view` | List organization roles with member counts |
| `POST /api/roles` | `roles.manage` | Create custom role with explicit granular permissions |
| `PATCH /api/roles/[id]` | `roles.manage` | Update role metadata and granular permissions |
| `DELETE /api/roles/[id]` | `roles.manage` | Soft-delete unassigned custom role (blocks system/owner roles) |
| `GET /api/invitations` | `invitations.view` | List organization invitations (auto-expires stale pending tokens) |
| `POST /api/invitations` | `invitations.manage` | Issue 7-day hashed invitation link for a role in active organization |
| `DELETE /api/invitations/[id]` | `invitations.manage` | Revoke a pending invitation |
| `GET /api/invitations/preview?token=...` | Public | Safely preview invited organization, role, and email |
| `POST /api/invitations/accept` | Authenticated (email match) | Accept invitation and join organization transactionally |
| `GET /api/audit-logs` | `audit.view` | Paginated audit log feed scoped strictly to active organization |
