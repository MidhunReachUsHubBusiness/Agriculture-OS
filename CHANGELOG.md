# Changelog

All notable changes to the Agriculture ERP Management System are documented in this file.

## [0.3.0] - 2026-12-24 — Phase 2: Farm & Land Management

### Added
- **Database Models (`src/modules/farms/models/`)**: Implemented organization-scoped `FarmModel`, `PlotModel`, `SoilRecordModel`, `WaterSourceModel`, and `LandDocumentModel` with compound tenant indexes.
- **Business Logic & Safeguards (`src/modules/farms/services/`)**:
  - Area conversion (`acres` ↔ `hectares`) and strict plot capacity checks preventing plot totals from exceeding parent farm area or shrinking farms below allocated plots.
  - Deletion safeguards blocking deletion of farms or cultivated/linked plots when dependent records exist.
  - Cross-organization and cross-farm integrity checks across manager assignments, plots, soil tests, water sources, and documents.
  - Plot utilization history appending (`POST /api/plots/[id]/utilization`) and farm/plot statistics aggregation.
- **Storage & Upload Validation**: Extended `src/lib/storage/upload.service.ts` with magic-byte validated JPEG/PNG/WEBP/PDF uploads (`<= 10 MB`) via `/api/uploads/land-asset`.
- **API Routes**: Added `/api/farms/*`, `/api/plots/*`, `/api/soil-records/*`, `/api/water-sources/*`, and `/api/land-documents/*`.
- **UI Pages (`src/app/(dashboard)/farms/`)**: Built Farm Dashboard, Farm Listing, Create Farm, Farm Details, Plot Listing, Create Plot, Plot Details, Soil Records, Water Sources, and Farm Reports (with Recharts charts and CSV export).
- **Seed & Tests**: Updated `src/scripts/seed.ts` with multi-tenant farm/land seed data and added `src/__tests__/phase2-farms.test.ts`.

## [0.2.0] - 2026-12-24 — Phase 1: Authentication & Organization Management

### Added
- Authentication, multi-organization management, memberships, 9 seeded roles + custom granular permissions, invitations, logo uploads, audit logging, and Phase 1 UI.

## [0.1.0] - 2026-12-24 — Phase 0: Project Foundation & Architecture

### Added
- Next.js `16.5.3` App Router, TypeScript, Tailwind CSS v4, `shadcn/ui`, Mongoose foundation, Zod env/input validation, UI shell, initial pages, `/api/health`, and Vitest suite.
