# Development Phases Roadmap

Each phase is implemented, verified, and approved independently before proceeding to the next phase.

| Phase | Name | Scope | Status |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Project Foundation & Architecture | Next.js App Router + TypeScript + Tailwind v4 + shadcn/ui setup, modular folder structure, Mongoose connection & transaction helper, base tenant schema & index conventions, Zod env validation, UI shell & shared components, initial pages, `/api/health`, Vitest suite, & core docs. | **Completed** |
| **Phase 1** | Authentication & Organization Management | `User`, `Organization`, `Role`, `Membership`, `Invitation`, and `AuditLog` models; Auth.js credentials auth + `proxy.ts` protection; registration, login, logout, forgot/reset password; multi-organization creation, settings, S3/Cloudinary logo upload, switching; 9 seeded roles + custom granular permissions; invitations & membership lifecycle; full Phase 1 UI; seed script. | **Completed** |
| **Phase 2** | Farm & Land Management | `Farm`, `Plot`, `SoilRecord`, `WaterSource`, and `LandDocument` models; farm/plot CRUD with capacity and deletion safeguards; farm manager assignment; plot boundaries, GPS, ownership/lease tracking, and utilization history; soil testing & fertility records; water source & quality management; land image/PDF upload validation; Recharts farm analytics & CSV reports; 10 Phase 2 UI pages. | **Completed** |
| **Phase 3** | Crop & Cultivation Management | `Crop`, `CropVariety`, `CropLifecycleTemplate`, `CultivationCycle`, `CultivationStage`, and `CultivationActivity` models; crop catalogue & variety CRUD; configurable per-crop lifecycle templates with custom stage builder; cultivation planning with plot capacity & deletion safeguards; interactive stage progression timeline; typed field activity logs; Recharts reports & CSV export; 9 UI pages. | **Completed** |
| **Phase 4** | Workforce, Suppliers & Inventory | **Employees** (profiles, wage rates, labor logs), **Suppliers** directory, and **Inventory** items with transactional stock movement ledger. | Planned |
| **Phase 5** | Procurement, Warehouses & Harvest | **Warehouses** (locations, batch balances, transfers), **Purchasing** (POs & atomic GRNs), and **Harvest** (yield/grade capture with atomic warehouse intake). | Planned |
| **Phase 6** | Commercial Operations (Customers & Sales) | **Customers** directory and **Sales** (orders, transactional warehouse dispatch, invoicing, and compensating returns/cancellations). | Planned |
| **Phase 7** | Finance, Executive Analytics & Hardening | **Finance** (income/expense ledger, AP/AR tied to Purchasing & Sales, labor/cultivation costing), Recharts executive dashboards, cross-tenant regression suite, and final documentation. | Planned |
