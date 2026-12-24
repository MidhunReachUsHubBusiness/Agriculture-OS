# Project Architecture

## Architectural Style

AgriCore ERP uses a **Modular Monolithic Architecture** inside a single Next.js App Router application. Next.js handles both frontend rendering (Server and Client Components) and backend execution (Route Handlers, Auth.js callbacks, `proxy.ts` request protection, database access, and validation) without any separate Express or Django service.

## Implemented Business Modules

```text
src/
  proxy.ts                        # Auth.js route & API protection
  app/
    (auth)/                       # /login, /register, /forgot-password, /reset-password
    (dashboard)/
      dashboard/                  # Workspace overview with live executive KPIs
      analytics/                  # Phase 11 Analytics & Reporting UI: /analytics
      organizations/              # /organizations/new, /organizations/select
      settings/                   # /settings/organization, /users, /roles, /invitations, /audit-logs
      profile/                    # /profile
      farms/                      # Phase 2 UI: /farms, /list, /new, /[id], /plots, /plots/new, /plots/[id], /soil-records, /water-sources, /reports
      crops/                      # Phase 3 Crop Master UI: /crops, /[id], /varieties, /reports
      cultivation/                # Phase 3 Cultivation UI: /cultivation, /new, /[id], /[id]/timeline, /activities
      tasks/                      # Phase 4 Field Operations UI: /tasks, /list, /new, /[id], /my, /team, /activities, /calendar, /timeline
      inventory/                  # Phase 5 Inventory UI: /inventory, /items, /items/[id], /stock, /movements, /warehouses, /reports/low-stock, /reports/expiry
      purchasing/                 # Phase 5 Procurement UI: /purchasing/suppliers, /orders, /orders/[id], /receipts
      workforce/                  # Phase 6 Workforce & Labour UI: /workforce, /employees, /employees/[id], /attendance, /labour
      machinery/                  # Phase 6 Machinery & Fleet UI: /machinery, /equipment, /equipment/[id], /maintenance, /fuel
      harvest/                    # Phase 7 Harvest & Post-Harvest UI: /harvest, /plans, /records, /batches, /quality
      sales/                      # Phase 8 Sales & Distribution UI: /sales, /customers, /products, /orders, /deliveries
      finance/                    # Phase 9 Finance & Accounting UI: /finance, /transactions, /costing, /reports
      notifications/              # Phase 10 Notification Center UI: /notifications
      settings/                   # /settings/organization, /users, /roles, /invitations, /audit-logs, /integrations, /jobs
    api/
      auth/                       # Auth.js + register + forgot/reset password
      organizations/              # Multi-org CRUD & switching
      memberships/, roles/, invitations/, audit-logs/, profile/
      farms/, plots/, soil-records/, water-sources/, land-documents/
      crops/, crop-varieties/, lifecycle-templates/, cultivation/
      tasks/                      # Task CRUD, assignment, status, verify, attachments, problems, history, stats
      inventory/                  # Categories, items, batches, stock movements, inter-warehouse transfers, dashboard stats
      warehouses/                 # Warehouse CRUD and deletion safeguards
      purchasing/                 # Suppliers, purchase orders/requisitions, approve/cancel, GRN, invoices, payments, returns
      workforce/                  # Employees, documents, daily attendance, leaves, labour & wage records, stats
      machinery/                  # Equipment, allocations, maintenance scheduling & completion, fuel consumption, stats
      harvest/                    # Plans, grades, records, traceable batches, receive/dispatch, inspections, wastage, stats
      warehouses/locations/       # Warehouse storage zone/bin/silo CRUD
      sales/                      # Customers, products, price lists, quotations, sales orders, deliveries, invoices, payments, returns, stats
      finance/                    # Accounts, transfers, expense categories, transactions, reports & costing
      notifications/              # Notification center, mark-read, preferences
      integrations/               # Non-secret integration settings & weather proxy
      jobs/                       # Persistent job queue listing, enqueue & CRON_SECRET worker trigger
      analytics/                  # MongoDB aggregation summary, paginated report & CSV/Excel/PDF exports
      uploads/logo/, uploads/land-asset/, uploads/task-attachment/, uploads/employee-document/
      health/
  modules/
    auth/                         # UserModel, AuditLogModel, auth/audit services, crypto helpers, ProfileSettingsView
    organizations/                # OrganizationModel, RoleModel, MembershipModel, InvitationModel, services, UI views
    farms/                        # FarmModel, PlotModel, SoilRecordModel, WaterSourceModel, LandDocumentModel, services, schemas, utils, UI views & charts
    crops/                        # CropModel, CropVarietyModel, CropLifecycleTemplateModel, services, guards, schemas, constants, UI views & reports
    cultivation/                  # CultivationCycleModel, CultivationStageModel, CultivationActivityModel, services, schemas, constants, UI views & charts
    tasks/                        # FieldTaskModel, TaskHistoryModel, services, guards, schemas, constants, worker/supervisor UI views & calendar
    inventory/                    # InventoryCategoryModel, InventoryItemModel, InventoryBatchModel, InventoryTransactionModel, atomic stock-ledger engine, UI views & reports
    warehouses/                   # WarehouseModel, warehouse service & UI view
    purchasing/                   # SupplierModel, PurchaseOrderModel, PurchaseOrderItemModel, GoodsReceiptModel, transactional PO/GRN/invoice/payment/return services & UI views
    workforce/                    # EmployeeModel, AttendanceModel, LeaveModel, WageRecordModel, attendance/wage engines & UI views
    machinery/                    # EquipmentModel, EquipmentAllocationModel, MaintenanceRecordModel, FuelRecordModel, fleet/maintenance/fuel engines & UI views
    harvest/                      # HarvestPlanModel, HarvestRecordModel, HarvestBatchModel, ProductGradeModel, QualityInspectionModel, WastageRecordModel, services & UI views
    sales/                        # CustomerModel, ProductModel, PriceListModel, QuotationModel, SalesOrderModel, SalesOrderItemModel, InvoiceModel, PaymentModel, DeliveryModel, SalesReturnModel, services & UI views
    finance/                      # FinanceAccountModel, ExpenseCategoryModel, FinancialTransactionModel, costing/P&L/cash-flow engines & UI views
    notifications/                # NotificationModel, NotificationPreferenceModel, BackgroundJobModel, dispatch & atomic worker engines, UI views
    integrations/                 # IntegrationConfigModel, env-only provider adapters (email, whatsapp, sms, weather), integration service & UI view
    analytics/                    # Zod filter schemas, MongoDB aggregation service, CSV/Excel/PDF export builders, AnalyticsDashboardView
  lib/
    auth/                         # Auth.js v5 config, server-session resolver, granular permissions & TenantContext guards
    db/                           # Cached Mongoose connection, withTransaction(), base tenant schema factories
    storage/                      # Magic-byte validator & S3/Cloudinary uploader (logos, images, PDFs)
    validations/, utils/
```

## Phase 2 Safeguards & Separation of Concerns

- **Server-Side Isolation & Permissions**: Every Farm/Plot/Soil/Water/Document service and API endpoint enforces `requireOrganizationContext("farms.view" | "farms.create" | "farms.update" | "farms.delete")` plus `assertRecordBelongsToTenant()`.
- **Farm Capacity Integrity**: Plot areas normalize to hectares (`src/modules/farms/utils/area.ts`) and cannot exceed remaining parent farm capacity; farms cannot shrink below existing allocated plots.
- **Deletion Safeguards**: Farms cannot be deleted while plots, soil tests, water sources, or documents exist; plots cannot be deleted while cultivated or linked to child records.
- **Cross-Entity Validation**: Assigned farm managers must hold active memberships in the same organization; plot-linked soil tests, water sources, and documents must belong to both the same organization and parent farm.

## Phase 3 Safeguards & Configurable Lifecycle Architecture

- **Server-Side Permissions & Tenant Isolation**: Every Crop and Cultivation service/API enforces `requireOrganizationContext(...)` with `crops.view/create/update/delete` or `cultivation.view/manage` permissions plus `assertRecordBelongsToTenant()`.
- **Configurable Lifecycle Workflows**: Different crops maintain independent `CropLifecycleTemplate` definitions (`offsetStartDay`, `estimatedDurationDays`, `isRequired`, checklist items) or custom cycle overrides materialized transactionally via `withTransaction()` into per-cycle `CultivationStage` records.
- **Stage Execution Rules**: Required lifecycle stages (`isRequired: true`) cannot be skipped (`409 ConflictError`); optional stages may be skipped; stage transitions record actual start/end timestamps automatically.
- **Plot Capacity & Deletion Integrity**: `createCultivationCycle` and `updateCultivationCycle` normalize cultivated area to hectares and verify available plot capacity against overlapping active/planned/harvest-ready cycles; plot status syncs cleanly between `available` and `cultivated`; deletion safeguards block removing crops, varieties, templates, cycles, stages, farms, or plots when linked operational records exist.

## Phase 4 Safeguards, Audit Trail & Cultivation Activity Sync

- **Granular Worker vs. Supervisor RBAC**: `tasks.view` and `tasks.update` allow Field Workers to view assigned work, update checklists/status, upload proof photos/PDFs, report field issues, and submit completions for verification (`completed`) ONLY on tasks assigned to them, while denying `create`, `assign`, `verify`, `cancel`, or `delete`. Supervisors/Managers use `tasks.assign` and `tasks.verify` to assign/reassign tasks, monitor team productivity, approve (`verified`), or reject (`rejected` with required reason).
- **Cultivation Activity Integration (`withTransaction`)**: Completing or verifying a task linked to a `cultivationCycleId` automatically creates or updates a corresponding `CultivationActivityModel` entry matching the task category and worker notes/metrics inside a MongoDB transaction.
- **Immutable Audit Trail**: Every task creation, assignment, reassignment, status change, proof upload, problem report, verification decision, and cultivation sync appends to `TaskHistoryModel` AND records a tenant `AuditLogModel` entry.

## Phase 5 Transactional Inventory, Procurement & Cultivation Consumption

- **Single Atomic Stock Ledger (`applyInventoryMovementTx`)**: Every change to `InventoryBatchModel.quantityOnHand` MUST execute inside `withTransaction()` alongside an immutable `InventoryTransactionModel` entry recording `quantityDelta`, `balanceBefore`, `balanceAfter`, `unitCost`, and `totalValue`.
- **Configurable Negative-Stock Policy**: `Organization.preferences.allowNegativeInventory` defaults to `false` (blocking insufficient stock with `409 ConflictError`). Organizations opting into negative balances still capture audit-tracked negative batch balances and ledger entries.
- **FEFO Batch Allocation & Weighted Costing**: Stock deductions without a manual `batchId` allocate across non-quarantined batches sorted by nearest `expiryDate` then `receivedAt` (FEFO/FIFO); stock receipts recalculate weighted `InventoryItem.averageUnitCost`.
- **Procurement Integrity**: Goods receipts validate remaining `orderedQuantity - receivedQuantity` before creating batches/transactions and updating PO status (`partially_received` -> `received`). Supplier invoices update `Supplier.outstandingBalance`, payments validate against payables, and purchase returns deduct stock atomically via `purchase_return` transactions.
- **Cultivation Input Consumption**: Logging a cultivation activity with `inventoryConsumption` atomically deducts seed/fertilizer/pesticide stock (`cultivation_consumption`) linked to both `cultivationCycleId` and `cultivationActivityId`, and blocks deletion of stock-linked activities (`409 ConflictError`).

## Phase 6 Workforce, Labour Costing & Machinery Fleet Architecture

- **Workforce RBAC & Tenant Isolation**: `employees.view` / `employees.manage` and `machinery.view` / `machinery.manage` govern all employee, attendance, leave, wage, equipment, maintenance, and fuel routes.
- **Audited Attendance & Labour Cost Allocation**: Daily check-in/out computes regular vs. overtime hours against employee `standardHoursPerDay`; edits require a `correctionReason` appended to `Attendance.correctionHistory`. `WageRecord` calculates daily, monthly, or hourly gross pay and associates labour expenses directly with `farmId`, `plotId`, and `cultivationCycleId` for Recharts cost analytics.
- **Machinery & Inventory Spare Parts Sync**: Equipment allocations guard availability and advance `Equipment.currentMeterHours` upon completion; fuel fills calculate `fuelEfficiencyLitersPerHour`; maintenance records & completions atomically deduct spare parts from `InventoryBatch` via `applyInventoryMovementTx` inside `withTransaction()`.

## Phase 7 Harvest Traceability & Post-Harvest Warehouse Ledger

- **End-to-End Traceability**: Every `HarvestRecord` transactionally generates a `HarvestBatch` carrying `organizationId`, `farmId`, `plotId`, `cultivationCycleId`, `cropId`, and `harvestDate`.
- **Atomic Warehouse Receiving & Wastage**: Receiving a batch (`receiveHarvestBatchIntoStorage`) executes `applyInventoryMovementTx` (`transactionType: "harvest_intake"`), verifies/updates `StorageLocation.currentOccupancyKg`, and links `inventoryBatchId` & `inventoryTransactionId`. Post-harvest `WastageRecord` creation deducts both batch balance, storage occupancy, and inventory ledger stock (`transactionType: "wastage"`).
- **Quality Quarantine Sync**: Failed/quarantined `QualityInspection` outcomes lock both `HarvestBatch` and linked `InventoryBatch` status to `"quarantined"`, blocking dispatch readiness.

## Phase 8 Sales, Dispatch Deduction & Financial Consistency

- **Dispatch-Only Inventory Deduction**: Creating or approving a `SalesOrder` sets `inventoryDeducted: false` and never mutates stock balances. Only transitioning a `Delivery` to `"dispatched"` executes `applyInventoryMovementTx` (`sales_dispatch`) inside `withTransaction()` and decrements any linked `HarvestBatch`.
- **Receivables Consistency**: Issuing an `Invoice` increments `Customer.outstandingBalance`; `recordSalesPayment` rejects payments exceeding `balanceDue` and decrements both `Invoice.balanceDue` and `Customer.outstandingBalance`; `createSalesReturn` guards against over-return, optionally restocks via `sales_return`, and applies invoice/customer credits atomically.

## Phase 9 Finance, Costing & Zero-Duplication Accounting

- **Unique Source Deduplication**: `FinancialTransactionModel` enforces a unique partial index on `{ organizationId, sourceType, sourceId }`, preventing duplicate recording of Purchasing/Sales transactions.
- **Live Operational Rollups**: P&L, Cash Flow, AP (`Supplier`), AR (`Customer`), Cultivation Costing (`seeds`, `fertilizers`, `pesticides`, `labour`, `machinery`, `fuel`, `irrigation`, `other`), Crop-wise Profitability, Farm-wise Profitability, and Monthly Summaries are computed directly from linked collections without duplicating Sales invoices, Supplier payments, or Wage records.

## Phase 10 Notifications, Env-Only Integrations & Persistent Job Worker

- **Environment-Only Credentials**: API keys and secrets are never persisted in MongoDB or sent to the browser. `upsertIntegrationConfig` strips secret-like keys (`secret`, `token`, `password`, `apiKey`) before storing non-secret metadata.
- **Graceful Degradation**: Disabled or unconfigured external adapters (Resend, Meta Cloud WhatsApp, Twilio SMS, OpenWeatherMap) return `status: "skipped"` recorded inside `Notification.deliveryRecords[]` without blocking core workflows.
- **Persistent Queue & Atomic Locking**: Background jobs (`low_stock_alerts`, `expiry_alerts`, `task_deadline_reminders`, `harvest_reminders`, `irrigation_reminders`, `payment_reminders`, `periodic_report`) run via `BackgroundJobModel` atomic `findOneAndUpdate` locking from `POST /api/jobs/run` (`Authorization: Bearer $CRON_SECRET` or `organization.manage`) or `src/scripts/run-jobs.ts`.

## Phase 11 Executive Dashboard, MongoDB Aggregations & Exports

- **Aggregation-Driven & Tenant-Safe**: All KPIs and 12 analytics datasets run via server-side MongoDB aggregation pipelines scoped to `context.organizationId`; passing a mismatched `organizationId` parameter throws `403 ForbiddenError`.
- **Permission-Aware Masking**: Restricted modules return `null` KPIs and empty arrays rather than exposing unauthorized figures.
- **Zero-Dependency Exports**: Generates RFC-4180 CSV (UTF-8 BOM), multi-sheet Excel SpreadsheetML (`.xls`), binary PDF 1.4 tabular reports, and browser-printable views directly from live filtered aggregations.
