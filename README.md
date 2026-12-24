# AgriCore ERP — Agriculture ERP Management System

Enterprise multi-tenant Agriculture Resource Planning platform built with a modular monolithic Next.js App Router architecture.

## Technology Stack

- **Framework**: Next.js `16.5.3` (App Router, Turbopack, TypeScript strict mode)
- **UI & Styling**: React `19.3.1`, Tailwind CSS v4, `shadcn/ui` (`@base-ui/react`), Lucide Icons, Sonner
- **Tables & Forms**: TanStack Table (`@tanstack/react-table` v8), React Hook Form, Zod
- **Analytics (Upcoming)**: Recharts
- **Database**: MongoDB Atlas with Mongoose ODM
- **Authentication (Phase 1)**: Auth.js (`next-auth` v5)
- **Testing**: Vitest (`vitest run`)

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and set your `MONGODB_URI` (MongoDB Atlas connection string), `AUTH_SECRET`, and storage credentials as needed:
   ```bash
   copy .env.example .env.local
   ```

3. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Verification scripts**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Current Status

- **Phase 0 (Completed)**: Project scaffolding, modular folder architecture, database & schema conventions, environment validation, RBAC/tenant contracts, UI layout & shared component library, initial pages, health endpoint, unit tests, and foundational documentation.

## Documentation Index

- [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md) — Modular monolith layout, separation of concerns, and multi-tenant isolation model
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — Mongoose connection lifecycle, base schema conventions, `organizationId` isolation, and index standards
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Standardized API response envelopes, error handling, and Phase 0 endpoints
- [DEVELOPMENT_PHASES.md](./DEVELOPMENT_PHASES.md) — Phased implementation roadmap (Phases 0–7)
- [CHANGELOG.md](./CHANGELOG.md) — Release and phase change history
