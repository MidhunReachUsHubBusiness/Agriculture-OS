# Changelog

All notable changes to the Agriculture ERP Management System are documented in this file.

## [1.2.0] - 2026-12-24 — Phase 11: Agriculture ERP Dashboard & Analytics

### Added
- **MongoDB Aggregation Analytics Module (`src/modules/analytics/`)**: Implemented `analytics.schema.ts`, `analytics.service.ts` (15 executive KPIs, 12 analytical views, zero-duplication expenses, permission-aware masking, strict cross-tenant `organizationId` guard, and pagination), and `export.ts` (UTF-8 CSV, multi-sheet Excel SpreadsheetML `.xls`, and binary PDF 1.4 generator).
- **API Routes**: Added `GET /api/analytics`, `GET /api/analytics/report`, and `GET /api/analytics/export?format=csv|excel|pdf`.
- **UI**: Built `AnalyticsDashboardView` (`/analytics`) with multi-filter bar, 15 KPI cards, Recharts visualizations, 12 tabbed paginated report tables, and CSV/Excel/PDF/Print export buttons. Enhanced main `/dashboard` with live aggregated executive KPIs and direct link to `/analytics`.
- **Tests**: Added `src/__tests__/phase11-analytics.test.ts` verifying CSV/Excel/PDF generation, cross-tenant rejection, permission masking, KPI/profitability/warehouse math, and pagination.

## [1.1.0] - 2026-12-24 — Phase 10: Notifications & External Integrations

### Added
- **Env & Audit Config**: Added Zod-validated env vars and helpers (`isEmailConfigured`, `isWhatsAppConfigured`, `isSmsConfigured`, `isWeatherConfigured`) in `src/lib/env.ts` and `.env.example`. Extended `AuditLogModel` `resourceType` with `"notification" | "integration" | "job"`.
- **Models (4 Tenant-Scoped)**: Added `NotificationModel` (with unique partial `{ organizationId, recipientUserId, dedupeKey }` index and `deliveryRecords[]`), `NotificationPreferenceModel`, `IntegrationConfigModel` (non-secret metadata only), and `BackgroundJobModel`.
- **Provider Adapters & Services**: Added pluggable adapters for Email (Resend), WhatsApp (Meta Cloud), SMS (Twilio), and Weather (OpenWeatherMap), plus `notification.service.ts`, `integration.service.ts`, `job-worker.service.ts`, and standalone CLI runner `src/scripts/run-jobs.ts`.
- **API Routes & 3 UI Pages**: Added `/api/notifications/*`, `/api/integrations/*`, `/api/jobs/*`, navbar unread bell badge, `/notifications`, `/settings/integrations`, and `/settings/jobs`.
- **Tests**: Added `src/__tests__/phase10-notifications-integrations.test.ts` verifying env helpers, deduplication, category opt-out, graceful skipped delivery tracking, secret stripping, RBAC, and atomic job claiming.

## [1.0.0] - 2026-12-24 — Phase 9: Finance & Accounting Management

### Added
- **Models & Audit Extension**: Added `FinanceAccountModel`, `ExpenseCategoryModel`, and `FinancialTransactionModel` (with unique partial `{ organizationId, sourceType, sourceId }` deduplication index). Extended `AuditLogModel` `resourceType` with `"finance"`.
- **Costing, P&L & Cash Flow Engine (`src/modules/finance/services/finance.service.ts`)**: Live rollups from Purchasing, Sales, Workforce, Machinery, Cultivation, and Harvest without duplicating transactions; calculates cultivation cost per hectare, cost per kg, harvest revenue via `HarvestBatch` traceability, crop/farm profitability, AP/AR, and monthly financial summaries.
- **API Routes & 4 UI Pages**: Added `/api/finance/*`, `/finance`, `/finance/transactions`, `/finance/costing`, and `/finance/reports`.
- **Tests**: Added `src/__tests__/phase9-finance.test.ts` verifying RBAC, deduplication, cash overdraft protection, transfers, and full P&L/Cash Flow/Cultivation costing math.

## [0.9.0] - 2026-12-24 — Phase 8: Sales & Distribution Management

### Added
- **Models & Ledger Extensions**: Added 10 tenant-scoped models (`Customer`, `Product`, `PriceList`, `Quotation`, `SalesOrder`, `SalesOrderItem`, `Invoice`, `Payment`, `Delivery`, `SalesReturn`). Extended `INVENTORY_TRANSACTION_TYPES` with `"sales_dispatch"` & `"sales_return"`, `INVENTORY_REFERENCE_TYPES` with `"sales_order"`, `"delivery"`, & `"sales_return"`, and `AuditLogModel` `resourceType` with `"customer" | "sales" | "invoice" | "payment" | "delivery"`.
- **Business Rules & Services (`src/modules/sales/services/sales.service.ts`)**: Enforces dispatch-only inventory deduction (`sales_dispatch`), harvest batch traceability on sold items, customer-specific price lists, invoice/payment/customer balance consistency, and guarded sales returns with optional restocking (`sales_return`).
- **API Routes & 5 UI Pages**: Added `/api/sales/*`, `/sales`, `/sales/customers`, `/sales/products`, `/sales/orders`, and `/sales/deliveries`.
- **Tests**: Added `src/__tests__/phase8-sales.test.ts` verifying RBAC, deferred inventory deduction, dispatch deduction + harvest batch sync, payment bounds, and return guards.

## [0.8.0] - 2026-12-24 — Phase 7: Harvest & Post-Harvest Management

### Added
- **Models & Ledger Extensions**: Reused `WarehouseModel` and added 7 tenant-scoped models: `StorageLocationModel`, `ProductGradeModel`, `HarvestPlanModel`, `HarvestRecordModel`, `HarvestBatchModel`, `QualityInspectionModel`, and `WastageRecordModel`. Extended `INVENTORY_TRANSACTION_TYPES` with `"harvest_intake"` and `"wastage"`, `INVENTORY_REFERENCE_TYPES` with `"harvest_batch"`, `"wastage_record"`, and `"quality_inspection"`, and `AuditLogModel` `resourceType` with `"harvest" | "storage" | "quality" | "wastage"`.
- **Traceability & Transactional Warehouse Workflows (`src/modules/harvest/services/harvest.service.ts`)**:
  - `createHarvestRecord` transactionally generates a `HarvestBatch` traceable to `organizationId`, `farmId`, `plotId`, `cultivationCycleId`, `cropId`, and `harvestDate`.
  - `receiveHarvestBatchIntoStorage` checks `StorageLocation` capacity and executes `applyInventoryMovementTx` (`harvest_intake`) inside `withTransaction()`.
  - `createQualityInspection` syncs `quarantine` / `rejected` outcomes to both `HarvestBatch` and linked `InventoryBatch` status.
  - `createWastageRecord` atomically deducts batch balance, storage occupancy, and `InventoryBatch` stock (`wastage`).
- **API Routes & 5 UI Pages**: Added `/api/harvest/*`, `/api/warehouses/locations/*`, `/harvest`, `/harvest/plans`, `/harvest/records`, `/harvest/batches`, and `/harvest/quality`.
- **Seed & Tests**: Extended `src/scripts/seed.ts` with Phase 7 harvest/post-harvest data and added `src/__tests__/phase7-harvest-warehouse.test.ts`.

## [0.7.0] - 2026-12-24 — Phase 6: Employee, Labour & Machinery Management

### Added
- **Permissions, Audit & Storage**: Added `machinery.view` and `machinery.manage` permissions (`src/lib/auth/types.ts`, `permissions.ts`), extended `AuditLogModel` `resourceType` with `"employee" | "attendance" | "leave" | "wage" | "equipment" | "maintenance" | "fuel"`, and added `validateEmployeeDocumentFile` + `POST /api/uploads/employee-document`.
- **Database Models (8 Tenant-Scoped Models)**:
  - Workforce (`src/modules/workforce/models/`): `EmployeeModel`, `AttendanceModel`, `LeaveModel`, `WageRecordModel`.
  - Machinery (`src/modules/machinery/models/`): `EquipmentModel`, `EquipmentAllocationModel`, `MaintenanceRecordModel`, `FuelRecordModel`.
- **Business Logic & Inventory Integration (`src/modules/workforce/services/` & `src/modules/machinery/services/`)**:
  - Employee registration, status/farm management, document attachments, and deletion guards.
  - Daily attendance check-in/out, automatic regular/overtime hours, audited attendance corrections (`correctionHistory`), and leave approval workflow.
  - Daily, monthly, and hourly wage calculation linking labour expenses directly to `farmId`, `plotId`, and `cultivationCycleId`, with Recharts farm/cycle cost analytics.
  - Tractor/equipment registry, field allocations with meter-hour tracking, fuel consumption with L/hr efficiency calculation, and maintenance/repair workflows with atomic inventory spare-parts deduction via `applyInventoryMovementTx`.
- **API Routes & 10 UI Pages**: Added `/api/workforce/*`, `/api/machinery/*`, `/workforce`, `/workforce/employees`, `/workforce/employees/[id]`, `/workforce/attendance`, `/workforce/labour`, `/machinery`, `/machinery/equipment`, `/machinery/equipment/[id]`, `/machinery/maintenance`, and `/machinery/fuel`.
- **Seed & Tests**: Extended `src/scripts/seed.ts` with Phase 6 employees, attendance, leaves, wages, tractors/sprayers, allocations, maintenance, and fuel logs; added `src/__tests__/phase6-workforce-machinery.test.ts`.

## [0.6.0] - 2026-12-24 — Phase 5: Inventory, Purchasing & Supplier Management

### Added
- **Organization Policy & Permissions (`src/modules/organizations/` & `src/lib/auth/`)**: Added `Organization.preferences.allowNegativeInventory` (`default: false`) to Organization Creation and Settings UI, extended `AuditLogModel` `resourceType` with `"inventory" | "warehouse" | "supplier" | "procurement"`, and updated `Farm Manager` role permissions (`inventory.manage`, `purchasing.view`, `warehouses.manage`).
- **Database Models (`src/modules/warehouses/models/`, `src/modules/inventory/models/`, `src/modules/purchasing/models/`)**: Implemented all 9 tenant-scoped models: `WarehouseModel`, `InventoryCategoryModel`, `InventoryItemModel`, `InventoryBatchModel`, `InventoryTransactionModel`, `SupplierModel`, `PurchaseOrderModel`, `PurchaseOrderItemModel`, and `GoodsReceiptModel`.
- **Transactional Stock & Procurement Engines (`src/modules/inventory/services/` & `src/modules/purchasing/services/`)**:
  - `applyInventoryMovementTx` ensures every balance adjustment creates a paired `InventoryTransaction` inside `withTransaction()`, supports FEFO batch allocation, updates weighted `averageUnitCost`, and enforces `allowNegativeInventory`.
  - Atomic inter-warehouse `transferInventoryStock` preserving batch numbers, expiry dates, and unit cost across warehouses.
  - Full PO lifecycle (`draft` / `requisition_pending` -> `approved` -> `ordered` -> `partially_received` -> `received`), atomic Goods Receipt (GRN) with over-receipt protection, supplier invoice & payment tracking against `outstandingBalance`, purchase returns with stock deduction, and deletion safeguards on stocked warehouses/items and obligations-linked suppliers.
- **Cultivation Consumption Integration (`src/modules/cultivation/`)**: Extended `CultivationActivityModel` & `createCultivationActivity` to accept optional `inventoryConsumption` (`{ itemId, warehouseId, batchId?, quantity }`) deducting seeds/fertilizers/pesticides atomically (`cultivation_consumption`) and preventing deletion of stock-linked activities.
- **API Routes & 12 UI Pages**: Added `/api/warehouses/*`, `/api/inventory/*`, `/api/purchasing/*`, Inventory Dashboard (`/inventory`), Item Listing (`/inventory/items`), Item Details (`/inventory/items/[id]`), Stock Overview (`/inventory/stock`), Stock Movements (`/inventory/movements`), Warehouses (`/inventory/warehouses`), Low-Stock Report (`/inventory/reports/low-stock`), Expiry Report (`/inventory/reports/expiry`), Suppliers (`/purchasing/suppliers`), Purchase Orders (`/purchasing/orders`), Order Details (`/purchasing/orders/[id]`), and Goods Receipts (`/purchasing/receipts`).
- **Seed & Tests**: Extended `src/scripts/seed.ts` with warehouses, all 8 inventory categories, SKUs, suppliers, POs, GRN, batches (including low-stock and expiring samples), and transactions; added `src/__tests__/phase5-inventory-purchasing.test.ts`.

## [0.5.0] - 2026-12-24 — Phase 4: Field Operations & Task Management

### Added
- **Permissions & RBAC (`src/lib/auth/`)**: Added granular `tasks.view`, `tasks.create`, `tasks.assign`, `tasks.update`, `tasks.verify`, and `tasks.delete` permissions and updated default role mappings (`Farm Manager`, `Agriculture Supervisor`, `Field Worker`). Extended `AuditLogModel` `resourceType` with `"task"`.
- **Database Models (`src/modules/tasks/models/`)**: Added tenant-scoped `FieldTaskModel` and `TaskHistoryModel` supporting 8 statuses (`draft`, `pending`, `assigned`, `in_progress`, `completed`, `verified`, `rejected`, `cancelled`), completion records, verification records, attachments, and problem reports.
- **Business Logic & Cultivation Integration (`src/modules/tasks/services/task.service.ts`)**:
  - Task CRUD, farm/plot/cycle/stage integrity validation, assignment/reassignment, worker execution guards, and supervisor verification/rejection workflow.
  - Transactional sync (`withTransaction`) creating or updating `CultivationActivityModel` whenever a cycle-linked task is completed or verified.
  - Immutable status audit trail recorded to both `TaskHistoryModel` and global `AuditLogModel`, plus team productivity aggregation.
- **Storage & API Routes**: Added `validateTaskAttachmentFile` + `POST /api/uploads/task-attachment` and full REST endpoints under `/api/tasks/*`.
- **UI Pages (`src/app/(dashboard)/tasks/`)**: Implemented Task Dashboard (`/tasks`), Task Listing (`/tasks/list`), Create Task (`/tasks/new`), Task Details (`/tasks/[id]`), My Tasks (`/tasks/my`), Team Task Management (`/tasks/team`), Field Activity Records (`/tasks/activities`), Task Calendar (`/tasks/calendar`), and Activity Timeline (`/tasks/timeline`).
- **Seed & Tests**: Seeded `worker@greenvalley.dev` + realistic Phase 4 tasks/history in `src/scripts/seed.ts` and added `src/__tests__/phase4-tasks.test.ts`.

## [0.4.0] - 2026-12-24 — Phase 3: Crop & Cultivation Management

### Added
- **Database Models (`src/modules/crops/models/` & `src/modules/cultivation/models/`)**: Implemented tenant-scoped `CropModel`, `CropVarietyModel`, `CropLifecycleTemplateModel`, `CultivationCycleModel`, `CultivationStageModel`, and `CultivationActivityModel`.
- **Crop Master & Configurable Lifecycle Templates (`src/modules/crops/services/`)**:
  - Crop catalogue CRUD with agronomic configuration (pH, temperature, water level, row/plant spacing, soil types, transplanting support).
  - Crop variety tracking (`maturityDays`, yield benchmarks, seed rate, resistance, quality traits).
  - Per-crop `CropLifecycleTemplate` builder supporting customizable stage order, day offsets, durations, required/optional flags, and checklists rather than one hardcoded workflow.
- **Cultivation Planning, Timeline & Field Activities (`src/modules/cultivation/services/`)**:
  - Transactional cultivation cycle creation validating remaining plot capacity (`acres` / `hectares`), crop/variety/template alignment, and syncing plot status/utilization history.
  - Stage workflow progression guarding required stages against skipping and tracking planned vs. actual transition dates and checklist items.
  - Structured field activity logging for planting, fertilizer, pesticide, irrigation, inspections, disease observations, and growth measurements.
  - Updated Farm & Plot deletion safeguards (`deleteFarm`, `deletePlot`) to block removing land linked to cultivation cycles.
- **API Routes**: Added `/api/crops/*`, `/api/crop-varieties/*`, `/api/lifecycle-templates/*`, and `/api/cultivation/*`.
- **UI Pages**: Built Crop Catalogue (`/crops`), Crop Details (`/crops/[id]`), Crop Varieties (`/crops/varieties`), Crop Reports (`/crops/reports` with Recharts & CSV export), Cultivation Dashboard (`/cultivation`), Plan Cycle (`/cultivation/new`), Cycle Details (`/cultivation/[id]`), Lifecycle Timeline (`/cultivation/[id]/timeline`), and Activity History (`/cultivation/activities`).
- **Seed & Tests**: Updated `src/scripts/seed.ts` with crops, varieties, distinct 5-stage/7-stage templates, active cycle, stages, and activities; added `src/__tests__/phase3-crops-cultivation.test.ts`.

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
