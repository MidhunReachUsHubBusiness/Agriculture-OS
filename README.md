# AgriCore ERP — Agriculture ERP Management System

Enterprise multi-tenant Agriculture Resource Planning platform built with a modular monolithic Next.js App Router architecture.

## Technology Stack

- **Framework**: Next.js `16.5.3` (App Router, Turbopack, TypeScript strict mode)
- **UI & Styling**: React `19.3.1`, Tailwind CSS v4, `shadcn/ui` (`@base-ui/react`), Lucide Icons, Sonner
- **Tables & Forms**: TanStack Table (`@tanstack/react-table` v8), React Hook Form, Zod
- **Authentication**: Auth.js (`next-auth` v5 Credentials + JWT + Next.js 16 `proxy.ts`)
- **Database**: MongoDB Atlas with Mongoose ODM
- **Object Storage**: S3-compatible (`@aws-sdk/client-s3`) or Cloudinary signed uploads
- **Analytics (Upcoming)**: Recharts
- **Testing**: Vitest (`vitest run`)

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and configure `MONGODB_URI`, `AUTH_SECRET`, and storage credentials:
   ```bash
   copy .env.example .env.local
   ```

3. **Seed sample multi-tenant development data** (once `MONGODB_URI` is configured):
   ```bash
   npm run seed
   ```
   Seeded accounts (password: `AgriSeed!2026`):
   - `owner@greenvalley.dev` (Organization Owner in Green Valley Estates, Admin in Sunrise Agro Cooperative)
   - `manager@greenvalley.dev` (Farm Manager in Green Valley Estates, Owner in Sunrise Agro Cooperative)
   - `finance@greenvalley.dev` (Accountant in Green Valley Estates)

4. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Verification scripts**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Current Status

- **Phase 0 (Completed)**: Project foundation, modular structure, database conventions, UI kit, initial routes, and core documentation.
- **Phase 1 (Completed)**: Authentication (register, login, logout, forgot/reset password, scrypt hashing, session & `proxy.ts` protection), multi-organization management, multi-org switching, invitations, membership management (suspend/reactivate/remove/role assignment), 9 initial roles + custom roles, granular permission authorization, logo upload validation + S3/Cloudinary integration, and audit logging.

## Documentation Index

- [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md) — Modular monolith layout, auth/session lifecycle, and multi-tenant isolation model
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — Mongoose schemas (`User`, `Organization`, `Role`, `Membership`, `Invitation`, `AuditLog`), indexes, and transactions
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Standardized response envelopes and Phase 0–1 REST endpoints
- [DEVELOPMENT_PHASES.md](./DEVELOPMENT_PHASES.md) — Phased implementation roadmap (Phases 0–7)
- [CHANGELOG.md](./CHANGELOG.md) — Release and phase change history
