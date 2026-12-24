# AgriCore ERP — Agriculture ERP Management System

Enterprise multi-tenant Agriculture Resource Planning platform built with a modular monolithic Next.js App Router architecture.

## Technology Stack

- **Framework**: Next.js `16.5.3` (App Router, Turbopack, TypeScript strict mode)
- **UI & Styling**: React `19.3.1`, Tailwind CSS v4, `shadcn/ui` (`@base-ui/react`), Lucide Icons, Sonner
- **Tables & Forms**: TanStack Table (`@tanstack/react-table` v8), React Hook Form, Zod
- **Analytics**: Recharts
- **Database**: MongoDB Atlas with Mongoose ODM
- **Authentication**: Auth.js (`next-auth` v5 Credentials + JWT + Next.js 16 `proxy.ts`)
- **Object Storage**: S3-compatible (`@aws-sdk/client-s3`) or Cloudinary signed uploads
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
   Seeds 2 demo organizations (`Green Valley Estates`, `Sunrise Agro Cooperative`), demo users (`owner@greenvalley.dev`, `manager@greenvalley.dev`, `finance@greenvalley.dev`, `worker@greenvalley.dev`, password: `AgriSeed!2026`), sample Farms, Plots, Soil Records, Water Sources, Land Documents, Crops, Varieties, Lifecycle Templates, Cultivation Cycles, Field Tasks, Inventory/POs, Employees/Wages, Equipment/Maintenance, and Harvest Plans, Records, Traceable Batches, Storage Locations, Quality Inspections & Wastage Records.

4. **Run development server**:
   ```bash
   npm run dev
   ```

5. **Verification scripts**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Current Status

- **Phase 0 (Completed)**: Project foundation, modular structure, database conventions, UI kit, initial routes, and core documentation.
- **Phase 1 (Completed)**: Authentication, multi-organization management, workspace switching, invitations, memberships, 9 initial roles + custom granular permissions, logo uploads, and audit logging.
- **Phase 2 (Completed)**: Farm & Land Management (`Farm`, `Plot`, `SoilRecord`, `WaterSource`, `LandDocument`), capacity & deletion safeguards, plot utilization history, Recharts analytics, CSV reports, and 10 UI pages.
- **Phase 3 (Completed)**: Crop & Cultivation Management (`Crop`, `CropVariety`, `CropLifecycleTemplate`, `CultivationCycle`, `CultivationStage`, `CultivationActivity`), configurable per-crop lifecycle templates, interactive stage progression timeline, plot area capacity & deletion safeguards, Recharts cultivation reports, CSV export, and 9 UI pages.
- **Phase 4 (Completed)**: Field Operations & Task Management (`FieldTask`, `TaskHistory`), 8-status execution lifecycle, worker vs. supervisor RBAC, proof photo/PDF uploads (`POST /api/uploads/task-attachment`), problem reporting, verification/rejection workflow, automatic transactional sync to `CultivationActivity`, task audit trail, calendar, team productivity analytics, and 9 UI pages.
- **Phase 5 (Completed)**: Inventory, Purchasing & Supplier Management (`Warehouse`, `InventoryCategory`, `InventoryItem`, `InventoryBatch`, `InventoryTransaction`, `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`, `GoodsReceipt`), atomic stock ledger (`withTransaction`), FEFO batch expiry & low-stock alerts, inter-warehouse transfers, configurable organization negative-stock policy, PO requisitions/approvals/GRNs/invoices/payments/returns, cultivation input consumption deduction, and 12 UI pages.
- **Phase 6 (Completed)**: Employee, Labour & Machinery Management (`Employee`, `Attendance`, `Leave`, `WageRecord`, `Equipment`, `EquipmentAllocation`, `MaintenanceRecord`, `FuelRecord`), daily attendance check-in/out & audited corrections, leave workflow, daily/monthly/hourly wage calculation allocated to farms, plots, & cultivation cycles, fleet allocations, operating hours, fuel efficiency, spare parts inventory deduction, Recharts analytics, and 10 UI pages.
- **Phase 7 (Completed)**: Harvest & Post-Harvest Management (`HarvestPlan`, `HarvestRecord`, `HarvestBatch`, `ProductGrade`, `Warehouse`, `StorageLocation`, `QualityInspection`, `WastageRecord`), full plot-to-warehouse traceability, atomic `harvest_intake` and `wastage` inventory transactions, storage capacity tracking, quality quarantine workflow, packaging & dispatch prep, Recharts analytics, and 5 UI pages.
- **Phase 8 (Completed)**: Sales & Distribution Management (`Customer`, `Product`, `PriceList`, `Quotation`, `SalesOrder`, `SalesOrderItem`, `Invoice`, `Payment`, `Delivery`, `SalesReturn`), deferred dispatch-only inventory deduction (`sales_dispatch`), harvest batch traceability on sold lines, customer-specific pricing, credit sales, partial/full payment receipts, returns with restock & credit notes, and 5 UI pages.
- **Phase 9 (Completed)**: Finance & Accounting Management (`FinanceAccount`, `ExpenseCategory`, `FinancialTransaction`), cash/bank accounts & transfers, deduplicated P&L & Cash Flow rollups across Purchasing/Sales/Workforce/Machinery/Cultivation, live Supplier AP & Customer AR balances, cultivation costing (`cost/ha`, `cost/kg`, profitability), crop/farm profitability, monthly summaries, and 4 UI pages.
- **Phase 10 (Completed)**: Notifications & External Integrations (`Notification`, `NotificationPreference`, `IntegrationConfig`, `BackgroundJob`), in-app notification center with navbar badge, read/unread & delivery tracking, per-user channel preferences & category overrides, pluggable env-only provider adapters (Email/Resend, WhatsApp/Meta Cloud, SMS/Twilio, Weather/OpenWeatherMap, S3/Cloudinary storage), persistent MongoDB-backed job queue (`POST /api/jobs/run` + `src/scripts/run-jobs.ts`), and 3 UI pages.
- **Phase 11 (Completed)**: Agriculture ERP Dashboard & Analytics — permission-aware MongoDB aggregation engine, 15 executive KPIs on `/dashboard` & `/analytics`, 12 analytical views (crop production, farm performance, plot productivity, cultivation profitability, inventory consumption, labour productivity, harvest comparisons, monthly sales/expenses, supplier/customer/warehouse performance), multi-dimensional filters, paginated report tables, and CSV / Excel (`.xls`) / PDF / print exports.

## Documentation Index

- [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [DEVELOPMENT_PHASES.md](./DEVELOPMENT_PHASES.md)
- [CHANGELOG.md](./CHANGELOG.md)
