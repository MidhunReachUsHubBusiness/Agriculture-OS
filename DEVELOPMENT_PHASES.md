# Development Phases Roadmap

Each phase is implemented, verified, and approved independently before proceeding to the next phase.

| Phase | Name | Scope | Status |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Project Foundation & Architecture | Next.js App Router + TypeScript + Tailwind v4 + shadcn/ui setup, modular folder structure, Mongoose connection & transaction helper, base tenant schema & index conventions, Zod env validation, RBAC/tenant contracts, UI layout & shared components (DataTable, Modals, States), initial pages (`/`, `/login`, `/dashboard`, `404`, `error`, `global-error`), `/api/health`, Vitest suite, & core docs. | **Completed** |
| **Phase 1** | Multi-Tenant Auth, RBAC, Audit & Storage | `Organization`, `User`, and `AuditLog` models, Auth.js credential authentication, password hashing, protected route `proxy.ts`, tenant onboarding/login flows, RBAC permission enforcement, file upload validation + S3/Cloudinary storage service, and dev seed script. | Pending Approval |
| **Phase 2** | Organization Admin, Farms & Land Plots | Organization settings, User/Role management UI & APIs, Audit log viewer, **Farms** module, and **Land Plots** module with acreage capacity validation. | Planned |
| **Phase 3** | Agronomy Core (Crops & Cultivation) | **Crops** catalog and **Cultivation** cycles/seasons, planting schedules, field activity logs, and plot allocation conflict guards. | Planned |
| **Phase 4** | Workforce, Suppliers & Inventory | **Employees** (profiles, wage rates, labor logs), **Suppliers** directory, and **Inventory** items with transactional stock movement ledger. | Planned |
| **Phase 5** | Procurement, Warehouses & Harvest | **Warehouses** (locations, batch balances, transfers), **Purchasing** (POs & atomic GRNs), and **Harvest** (yield/grade capture with atomic warehouse intake). | Planned |
| **Phase 6** | Commercial Operations (Customers & Sales) | **Customers** directory and **Sales** (orders, transactional warehouse dispatch, invoicing, and compensating returns/cancellations). | Planned |
| **Phase 7** | Finance, Executive Analytics & Hardening | **Finance** (income/expense ledger, AP/AR tied to Purchasing & Sales, labor/cultivation costing), Recharts executive dashboards, cross-tenant regression suite, and final documentation. | Planned |
