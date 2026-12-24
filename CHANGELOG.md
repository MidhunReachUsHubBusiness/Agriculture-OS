# Changelog

All notable changes to the Agriculture ERP Management System are documented in this file.

## [0.1.0] - 2026-12-24 — Phase 0: Project Foundation & Architecture

### Added
- **Project Setup**: Initialized Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript strict mode, Tailwind CSS v4, ESLint, `shadcn/ui` (`base-nova`), Mongoose `9.13.6`, Zod `4.6.7`, React Hook Form, TanStack Table v8, Recharts, Sonner, `next-auth` v5 beta, and Vitest.
- **Modular Structure**: Created `src/app/`, `src/components/{ui,layout,shared}/`, `src/modules/`, `src/lib/{db,auth,validations,utils}/`, `src/models/`, `src/services/`, `src/hooks/`, `src/types/`, and `src/constants/`.
- **Database & Environment Foundation**: Added Zod env validation (`src/lib/env.ts`), `.env.example`, cached MongoDB connection & transaction helper (`src/lib/db/connection.ts`), and reusable multi-tenant schema & index factories (`src/lib/db/base-schema.ts`).
- **Auth & Tenant Guard Contracts**: Added RBAC roles/permissions (`src/lib/auth/permissions.ts`) and strict server-side `organizationId` filtering helpers (`src/lib/auth/tenant-context.ts`).
- **UI Foundation**: Applied agriculture-inspired green/neutral theme tokens (`src/app/globals.css`) and built responsive `DashboardShell`, `AppSidebar`, `AppNavbar`, `MainContainer`, `AppBreadcrumb`, `PageHeader`, `DataTable`, `FormModal`, `ConfirmDialog`, `FormFieldWrapper`, `StatCard`, and loading/empty/error state components.
- **Initial Pages & Endpoint**: Added Landing page (`/`), Login placeholder (`/login`), Dashboard placeholder (`/dashboard`), 404 (`not-found.tsx`), error boundaries (`error.tsx`, `global-error.tsx`), and `GET /api/health`.
- **Tests & Documentation**: Added Vitest foundation tests (`src/__tests__/foundation.test.ts`) and initialized `README.md`, `PROJECT_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `DEVELOPMENT_PHASES.md`, and `CHANGELOG.md`.
