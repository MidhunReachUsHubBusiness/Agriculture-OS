# API Documentation

All Next.js App Router API routes return the standardized envelope `{ success, data, error, meta? }` (`src/lib/utils/api-response.ts`).

---

## Phase 0 & Phase 1 Endpoints
- `GET /api/health`
- `/api/auth/*` (`[...nextauth]`, `register`, `forgot-password`, `reset-password`)
- `/api/profile`, `/api/profile/password`
- `/api/organizations`, `/api/organizations/current`, `/api/organizations/switch`
- `/api/memberships`, `/api/memberships/[id]`, `/api/memberships/[id]/suspend`, `/api/memberships/[id]/reactivate`
- `/api/roles`, `/api/roles/[id]`
- `/api/invitations`, `/api/invitations/[id]`, `/api/invitations/preview`, `/api/invitations/accept`
- `/api/audit-logs`, `/api/uploads/logo`

---

## Phase 2 Endpoints — Farm & Land Management

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/farms` | `farms.view` | Paginated farm listing with search, status/type filters, sorting & plot allocation stats |
| `POST /api/farms` | `farms.create` | Register a farm with area, location/GPS, manager assignment, and ownership/lease info |
| `GET /api/farms/[id]` | `farms.view` | Fetch farm details with plot capacity utilization & manager metadata |
| `PATCH /api/farms/[id]` | `farms.update` | Update farm details (blocks shrinking below allocated plots) |
| `DELETE /api/farms/[id]` | `farms.delete` | Soft-delete farm (blocks with `409` if plots, soil records, water sources, or documents exist) |
| `GET /api/farms/stats` | `farms.view` | Aggregated farm, plot capacity, soil type, ownership, and water source metrics |
| `GET /api/plots` | `farms.view` | Paginated plot listing filtered by `farmId`, `status`, `soilType`, `search` |
| `POST /api/plots` | `farms.create` | Create a plot inside a parent farm (enforces remaining farm area capacity) |
| `GET /api/plots/[id]` | `farms.view` | Fetch plot details, boundaries, GPS, and utilization history |
| `PATCH /api/plots/[id]` | `farms.update` | Update plot metadata, status, boundaries, or capacity |
| `DELETE /api/plots/[id]` | `farms.delete` | Soft-delete plot (blocks if cultivated or linked to soil/water/document records) |
| `POST /api/plots/[id]/utilization` | `farms.update` | Append a plot utilization history entry |
| `GET /api/soil-records` | `farms.view` | Paginated soil test & fertility listing filtered by `farmId`, `plotId`, `fertilityRating` |
| `POST /api/soil-records` | `farms.create` | Record soil testing & NPK/pH fertility history |
| `DELETE /api/soil-records/[id]` | `farms.delete` | Soft-delete a soil record |
| `GET /api/water-sources` | `farms.view` | Paginated water sources filtered by `farmId`, `sourceType`, `status` |
| `POST /api/water-sources` | `farms.create` | Register water source with capacity, flow rate, salinity, and plot links |
| `PATCH /api/water-sources/[id]` | `farms.update` | Update water source configuration or operational status |
| `DELETE /api/water-sources/[id]` | `farms.delete` | Soft-delete a water source |
| `GET /api/land-documents` | `farms.view` | List farm/plot documents and field images |
| `POST /api/land-documents` | `farms.create` | Attach uploaded or external document/image metadata to a farm or plot |
| `DELETE /api/land-documents/[id]` | `farms.delete` | Soft-delete a land document |
| `POST /api/uploads/land-asset` | `farms.create` | Validate magic bytes (PNG/JPEG/WEBP/PDF <= 10 MB) and upload to S3 or Cloudinary |


---

## Phase 3 Endpoints — Crop & Cultivation Management

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/crops` | `crops.view` | Paginated crop catalogue with search, category/status filters & variety/template counts |
| `POST /api/crops` | `crops.create` | Register a crop with agronomic configuration (pH, temperature, water, spacing, soil compatibility) |
| `GET /api/crops/[id]` | `crops.view` | Fetch crop details and counts |
| `PATCH /api/crops/[id]` | `crops.update` | Update crop profile and agronomic baseline |
| `DELETE /api/crops/[id]` | `crops.delete` | Soft-delete crop (blocks with `409` if varieties, templates, or cultivation cycles exist) |
| `GET /api/crop-varieties` | `crops.view` | Paginated crop varieties filtered by `cropId`, `status`, `search` |
| `POST /api/crop-varieties` | `crops.create` | Create cultivar variety with maturity days, expected yield & seed rate |
| `PATCH /api/crop-varieties/[id]` | `crops.update` | Update crop variety attributes |
| `DELETE /api/crop-varieties/[id]` | `crops.delete` | Soft-delete variety (blocks with `409` if linked cultivation cycles exist) |
| `GET /api/lifecycle-templates` | `crops.view` | List configurable crop lifecycle stage templates (`cropId` filter optional) |
| `POST /api/lifecycle-templates` | `crops.create` | Create a crop lifecycle template with ordered stages, offsets, durations & checklists |
| `PATCH /api/lifecycle-templates/[id]` | `crops.update` | Update template stages or default designation |
| `DELETE /api/lifecycle-templates/[id]` | `crops.delete` | Soft-delete lifecycle template (blocks if referenced by cultivation cycles) |
| `GET /api/cultivation` | `cultivation.view` | Paginated cultivation cycles filtered by `farmId`, `plotId`, `cropId`, `status`, `search` |
| `POST /api/cultivation` | `cultivation.manage` | Create cycle transactionally, validate plot capacity, materialize stages & sync plot status |
| `GET /api/cultivation/[id]` | `cultivation.view` | Fetch cultivation cycle details & live stage progress |
| `PATCH /api/cultivation/[id]` | `cultivation.manage` | Update cycle schedule, cultivated area (rechecking plot capacity), yield or manager |
| `DELETE /api/cultivation/[id]` | `cultivation.manage` | Soft-delete planned/cancelled/completed cycle (blocks if active/harvested or activities exist) |
| `GET /api/cultivation/stats` | `cultivation.view` | Aggregated cultivation metrics (`areaByCrop`, `areaByCategory`, `cyclesByStatus`, `activitiesByType`) |
| `GET /api/cultivation/[id]/stages` | `cultivation.view` | List ordered lifecycle stages for a cycle |
| `POST /api/cultivation/[id]/stages` | `cultivation.manage` | Add a custom lifecycle stage to an active/planned cycle |
| `PATCH /api/cultivation/[id]/stages/[stageId]` | `cultivation.manage` | Update stage status (`skipped` blocked for `isRequired: true`), dates, checklist or notes |
| `DELETE /api/cultivation/[id]/stages/[stageId]` | `cultivation.manage` | Soft-delete a stage (blocks if field activities reference it) |
| `GET /api/cultivation/activities` | `cultivation.view` | Org-wide paginated field activity history (`farmId`, `cropId`, `activityType`, `search`) |
| `GET /api/cultivation/[id]/activities` | `cultivation.view` | Cycle-scoped chronological cultivation activity log |
| `POST /api/cultivation/[id]/activities` | `cultivation.manage` | Record planting, fertilizer, pesticide, irrigation, inspection, disease, or growth measurement |
| `DELETE /api/cultivation/[id]/activities/[activityId]` | `cultivation.manage` | Soft-delete an activity record |


---

## Phase 4 Endpoints — Field Operations & Task Management

| Method & Path | Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/tasks` | `tasks.view` | Paginated tasks filtered by `scope` (`all \| my \| team \| pending_review`), `status`, `priority`, `category`, `farmId`, `plotId`, `cultivationCycleId`, `assigneeUserId`, `dueFrom`, `dueTo`, `search` |
| `POST /api/tasks` | `tasks.create` | Create field task linked to farm, plot, cultivation cycle/stage, and optional assignee (`tasks.assign` required if assigning on create) |
| `GET /api/tasks/[id]` | `tasks.view` | Fetch hydrated task details, completion record, verification decision, problem reports, and attachments |
| `PATCH /api/tasks/[id]` | `tasks.create \| tasks.assign` | Update task definition, links, schedule, or checklist |
| `DELETE /api/tasks/[id]` | `tasks.delete` | Soft-delete task (blocks `verified` and `in_progress` tasks) |
| `POST /api/tasks/[id]/assign` | `tasks.assign` | Assign or reassign task worker/supervisor and append audit trail |
| `PATCH /api/tasks/[id]/status` | `tasks.update` | Worker/supervisor status update, checklist toggle, completion submission (`completed` automatically syncs linked `CultivationActivity`) |
| `POST /api/tasks/[id]/verify` | `tasks.verify` | Supervisor approval (`verified`, syncs `CultivationActivity`) or rejection (`rejected` with required reason) |
| `POST /api/tasks/[id]/attachments` | `tasks.update` | Attach uploaded photo/PDF proof or external link metadata to task |
| `DELETE /api/tasks/[id]/attachments/[attachmentId]` | `tasks.update` | Remove attachment from task and log audit history |
| `POST /api/tasks/[id]/problems` | `tasks.update` | Submit severity-rated field problem report and write audit trail |
| `GET /api/tasks/[id]/history` | `tasks.view` | Per-task chronological status and action audit trail |
| `GET /api/tasks/history` | `tasks.view` | Organization-wide task activity timeline feed |
| `GET /api/tasks/stats` | `tasks.view` | Dashboard summary metrics (`byStatus`, `byPriority`, `byCategory`, `teamProductivity`) |
| `POST /api/uploads/task-attachment` | `tasks.update \| tasks.create` | Validate magic bytes (JPEG/PNG/WEBP/PDF <= 10 MB) and upload task evidence to S3 or Cloudinary |

---

## Phase 5 Inventory, Warehouses & Purchasing APIs

All Phase 5 routes require an authenticated organization session (`requireOrganizationContext(...)`) and enforce strict server-side `organizationId` isolation.

### Warehouses (`/api/warehouses`)
| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/warehouses` | `warehouses.view` | Paginated, filtered list of warehouses with batch count & stock valuation |
| `POST /api/warehouses` | `warehouses.manage` | Create warehouse/store/bunker/cold-storage with optional farm assignment |
| `GET /api/warehouses/[id]` | `warehouses.view` | Get warehouse details and stock summary |
| `PATCH /api/warehouses/[id]` | `warehouses.manage` | Update warehouse details and storage controls |
| `DELETE /api/warehouses/[id]` | `warehouses.manage` | Soft-delete warehouse (blocks if stocked batches or open POs exist) |

### Inventory Categories, Items, Batches, Movements & Transfers (`/api/inventory`)
| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/inventory/stats` | `inventory.view` | Inventory & procurement dashboard metrics, low-stock count, expiring batch count, & Recharts valuation series |
| `GET /api/inventory/categories` | `inventory.view` | List organization product categories across all 8 groups |
| `POST /api/inventory/categories` | `inventory.manage` | Create product category with batch/expiry defaults |
| `PATCH /api/inventory/categories/[id]` | `inventory.manage` | Update category defaults |
| `DELETE /api/inventory/categories/[id]` | `inventory.manage` | Soft-delete category (blocked if items exist) |
| `GET /api/inventory/items` | `inventory.view` | Search/filter SKUs (supports `lowStockOnly=true` and `itemGroup`) |
| `POST /api/inventory/items` | `inventory.manage` | Register inventory SKU with reorder threshold & costing policy |
| `GET /api/inventory/items/[id]` | `inventory.view` | Fetch item details and aggregated on-hand valuation |
| `PATCH /api/inventory/items/[id]` | `inventory.manage` | Update SKU configuration |
| `DELETE /api/inventory/items/[id]` | `inventory.manage` | Soft-delete SKU (blocks if stock on hand or PO lines exist) |
| `GET /api/inventory/batches` | `inventory.view` | Paginated batch/lot balances across warehouses (supports `expiringWithinDays`) |
| `GET /api/inventory/movements` | `inventory.view` | Paginated immutable `InventoryTransaction` audit history |
| `POST /api/inventory/movements` | `inventory.manage` | Execute transactional `stock_in`, `stock_out`, `adjustment_in`, or `adjustment_out` |
| `POST /api/inventory/transfers` | `inventory.manage` | Execute atomic inter-warehouse stock transfer (`transfer_out` + `transfer_in`) |

### Suppliers, Purchase Orders & Goods Receipts (`/api/purchasing`)
| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/purchasing/suppliers` | `purchasing.view` | List suppliers with PO count, total spend, and outstanding AP balance |
| `POST /api/purchasing/suppliers` | `purchasing.manage` | Register supplier directory profile |
| `GET /api/purchasing/suppliers/[id]` | `purchasing.view` | Get supplier profile and payables summary |
| `PATCH /api/purchasing/suppliers/[id]` | `purchasing.manage` | Update supplier profile/payment terms |
| `DELETE /api/purchasing/suppliers/[id]` | `purchasing.manage` | Soft-delete supplier (blocks if POs or outstanding balance exist) |
| `GET /api/purchasing/orders` | `purchasing.view` | List purchase requisitions and purchase orders |
| `POST /api/purchasing/orders` | `purchasing.manage` | Create requisition or purchase order with line items (`PurchaseOrderItem`) |
| `GET /api/purchasing/orders/[id]` | `purchasing.view` | Get PO details, line receipt progress, invoices, payments, & returns |
| `POST /api/purchasing/orders/[id]/approve` | `purchasing.manage` | Approve pending requisition / PO into `ordered` |
| `POST /api/purchasing/orders/[id]/cancel` | `purchasing.manage` | Cancel unreceived requisition or PO |
| `POST /api/purchasing/orders/[id]/invoices` | `purchasing.manage` | Record supplier invoice and increment supplier `outstandingBalance` |
| `POST /api/purchasing/orders/[id]/payments` | `purchasing.manage` | Record supplier payment (validates against `outstandingBalance`) |
| `POST /api/purchasing/orders/[id]/returns` | `purchasing.manage` | Record purchase return, deduct stock atomically, & credit payables |
| `GET /api/purchasing/receipts` | `purchasing.view` | List posted Goods Receipt Notes (GRNs) |
| `POST /api/purchasing/receipts` | `purchasing.manage` | Receive ordered items into warehouse batches with transactional ledger updates |

### Phase 3 Extension (`POST /api/cultivation/[id]/activities`)
- Accepts optional `inventoryConsumption: { itemId, warehouseId, batchId?, quantity }` to deduct inputs atomically inside the activity transaction (`cultivation_consumption`).

---

## Phase 6 Workforce, Labour & Machinery APIs

### Workforce, Attendance, Leaves & Wages (`/api/workforce`)
| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/workforce/stats` | `employees.view` | Workforce headcount, today's attendance, pending leaves, & labour cost breakdown by farm/cycle |
| `GET /api/workforce/employees` | `employees.view` | List/search employees by department, category, status, & farm |
| `POST /api/workforce/employees` | `employees.manage` | Register employee with employment details & wage configuration |
| `GET /api/workforce/employees/[id]` | `employees.view` | Get employee profile, wage configuration, & attached documents |
| `PATCH /api/workforce/employees/[id]` | `employees.manage` | Update employee profile, status, farm assignment, & wage rates |
| `DELETE /api/workforce/employees/[id]` | `employees.manage` | Soft-delete employee (blocked if approved/paid wages or active equipment allocations exist) |
| `POST /api/workforce/employees/[id]/documents` | `employees.manage` | Attach employee ID/contract/license/safety document metadata |
| `DELETE /api/workforce/employees/[id]/documents` | `employees.manage` | Remove document attachment by `documentId` query param |
| `POST /api/uploads/employee-document` | `employees.manage` | Validate magic bytes (JPEG/PNG/WEBP/PDF <= 10 MB) and upload employee document |
| `GET /api/workforce/attendance` | `employees.view` | List daily attendance records with regular/overtime hours |
| `POST /api/workforce/attendance` | `employees.manage` | Record daily check-in/check-out & calculate regular/overtime hours |
| `PATCH /api/workforce/attendance/[id]` | `employees.manage` | Check out or apply audited attendance correction (`correctionReason` required) |
| `GET /api/workforce/leaves` | `employees.view` | List employee leave requests |
| `POST /api/workforce/leaves` | `employees.manage` | Create leave request with computed day count |
| `POST /api/workforce/leaves/[id]/review` | `employees.manage` | Approve, reject (reason required), or cancel leave request |
| `GET /api/workforce/wages` | `employees.view` | List labour & wage calculation records |
| `POST /api/workforce/wages` | `employees.manage` | Calculate daily/monthly/hourly wages linked to farm, plot, & cultivation cycle |
| `PATCH /api/workforce/wages/[id]/status` | `employees.manage` | Approve, mark paid, or cancel wage record |

### Machinery, Allocations, Maintenance & Fuel (`/api/machinery`)
| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/machinery/stats` | `machinery.view` | Fleet status, total meter hours, fuel spend, & maintenance cost analytics |
| `GET /api/machinery/equipment` | `machinery.view` | List tractors & agricultural equipment |
| `POST /api/machinery/equipment` | `machinery.manage` | Register tractor/equipment with meter hours & service schedule |
| `GET /api/machinery/equipment/[id]` | `machinery.view` | Get equipment details |
| `PATCH /api/machinery/equipment/[id]` | `machinery.manage` | Update equipment profile & service intervals |
| `DELETE /api/machinery/equipment/[id]` | `machinery.manage` | Soft-delete equipment (blocked if active allocations or open maintenance exist) |
| `GET /api/machinery/allocations` | `machinery.view` | List equipment allocations to farms/plots/cycles |
| `POST /api/machinery/allocations` | `machinery.manage` | Allocate available equipment and set status to `allocated` |
| `POST /api/machinery/allocations/[id]/complete` | `machinery.manage` | Return equipment, log operating hours, & update `currentMeterHours` |
| `GET /api/machinery/maintenance` | `machinery.view` | List scheduled maintenance, repairs, and parts used |
| `POST /api/machinery/maintenance` | `machinery.manage` | Schedule/log maintenance & atomically deduct spare parts from inventory |
| `POST /api/machinery/maintenance/[id]/complete` | `machinery.manage` | Complete maintenance, restore equipment status, & update service due hours |
| `GET /api/machinery/fuel` | `machinery.view` | List fuel consumption logs with L/hr efficiency |
| `POST /api/machinery/fuel` | `machinery.manage` | Record fuel fill, compute efficiency, update meter hours, & optionally deduct fuel stock |

---

## Phase 7 Harvest, Post-Harvest & Storage APIs

| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/harvest/stats` | `harvest.view` | Yield, losses, labour cost, storage balance, wastage, & Recharts production series |
| `GET /api/harvest/grades` | `harvest.view` | List product quality grades |
| `POST /api/harvest/grades` | `harvest.manage` | Create product quality grade |
| `GET /api/harvest/plans` | `harvest.view` | List harvest plans and schedules |
| `POST /api/harvest/plans` | `harvest.manage` | Schedule harvest plan linked to cultivation cycle |
| `GET /api/harvest/records` | `harvest.view` | List plot/cycle harvest records |
| `POST /api/harvest/records` | `harvest.manage` | Log harvest record and atomically generate traceable `HarvestBatch` |
| `GET /api/harvest/batches` | `harvest.view` | List traceable harvest batches |
| `POST /api/harvest/batches/[id]/receive` | `harvest.manage` | Receive harvest batch into warehouse storage location and create `harvest_intake` inventory transaction |
| `POST /api/harvest/batches/[id]/dispatch` | `harvest.manage` | Update packaging, prepare for dispatch, or mark dispatched (blocks quarantined batches) |
| `GET /api/harvest/inspections` | `harvest.view` | List quality inspections |
| `POST /api/harvest/inspections` | `harvest.manage` | Record inspection and auto-sync batch / `InventoryBatch` quarantine status |
| `GET /api/harvest/wastage` | `harvest.view` | List spoilage and wastage records |
| `POST /api/harvest/wastage` | `harvest.manage` | Record wastage and atomically deduct batch, storage occupancy, & `wastage` inventory stock |
| `GET /api/warehouses/locations` | `warehouses.view` | List storage zones, bins, silos, and cold rooms |
| `POST /api/warehouses/locations` | `warehouses.manage` | Create storage location inside a warehouse |
| `DELETE /api/warehouses/locations/[id]` | `warehouses.manage` | Soft-delete unoccupied storage location |

---

## Phase 8 Sales & Distribution APIs

| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/sales/stats` | `sales.view` | Revenue, receivables, collections, active deliveries, & Recharts series |
| `GET / POST /api/sales/customers` | `sales.view` / `sales.manage` | List & register customers |
| `GET / POST /api/sales/products` | `sales.view` / `sales.manage` | List & create saleable products |
| `GET / POST /api/sales/price-lists` | `sales.view` / `sales.manage` | Manage customer-specific price lists |
| `GET / POST /api/sales/quotations` | `sales.view` / `sales.manage` | Create customer quotations |
| `GET / POST /api/sales/orders` | `sales.view` / `sales.manage` | List & create sales orders (inventory NOT reduced) |
| `POST /api/sales/orders/[id]/approve` | `sales.manage` | Approve sales order for delivery |
| `GET / POST /api/sales/deliveries` | `sales.view` / `sales.manage` | Schedule deliveries & transport assignment |
| `PATCH /api/sales/deliveries/[id]/status` | `sales.manage` | Dispatch (deducts inventory & updates `HarvestBatch`) or confirm delivery |
| `GET / POST /api/sales/invoices` | `sales.view` / `sales.manage` | Issue sales invoices & update customer balance |
| `GET / POST /api/sales/payments` | `sales.view` / `sales.manage` | Record partial/full payments & receipts |
| `GET / POST /api/sales/returns` | `sales.view` / `sales.manage` | Record returns, optional restock, & credit adjustments |

---

## Phase 9 Finance & Accounting APIs

| Method & Path | Required Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/finance/reports` | `finance.view` | Consolidated P&L, Cash Flow, AP/AR, cultivation costing, crop/farm profitability, & monthly summaries |
| `GET / POST /api/finance/accounts` | `finance.view` / `finance.manage` | List & create cash/bank accounts |
| `POST /api/finance/transfers` | `finance.manage` | Atomic internal cash/bank account transfer |
| `GET / POST /api/finance/categories` | `finance.view` / `finance.manage` | List & create expense categories |
| `GET / POST /api/finance/transactions` | `finance.view` / `finance.manage` | List & record auditable income/expense/payment transactions (deduplicated by `sourceType` + `sourceId`) |


---

## Phase 10 Endpoints — Notifications, Integrations & Scheduled Jobs

| Method & Path | Auth / Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/notifications` | Authenticated org member | List current user's notifications & unread count (`unreadOnly`, `category`, `limit`) |
| `POST /api/notifications` | `organization.manage` | Dispatch notification across enabled channels with dedupe & delivery tracking |
| `PATCH /api/notifications/[id]/read` | Recipient only | Mark single notification as read |
| `POST /api/notifications/mark-all-read` | Authenticated org member | Mark all unread notifications for current user as read |
| `GET /api/notifications/preferences` | Authenticated org member | Fetch user notification channel preferences & category overrides |
| `PUT /api/notifications/preferences` | Authenticated org member | Update user notification channel preferences & quiet hours |
| `GET /api/integrations` | `organization.view` | List integration statuses, active env providers & required env var names (no secrets) |
| `PUT /api/integrations` | `organization.manage` | Update non-secret integration config (strips secret-like keys automatically) |
| `GET /api/integrations/weather` | `organization.view` | Fetch current weather snapshot via configured `WEATHER_PROVIDER` |
| `GET /api/jobs` | `organization.manage` | List persistent background job queue history |
| `POST /api/jobs` | `organization.manage` | Enqueue a persistent background job (`low_stock_alerts`, `expiry_alerts`, etc.) |
| `POST /api/jobs/run` | `Bearer $CRON_SECRET` OR `organization.manage` | Atomically claim and execute due background jobs with retry/backoff |


---

## Phase 11 Endpoints — Executive Analytics & Reporting

| Method & Path | Auth / Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/analytics` | Authenticated org member (permission-masked) | Aggregated 15 executive KPIs, 12 analytics datasets & lightweight filter options (`dateFrom`, `dateTo`, `farmId`, `plotId`, `cropId`, `cultivationCycleId`, `productCategory`) |
| `GET /api/analytics/report` | Authenticated org member (permission-masked) | Paginated report rows for any `section` (`crop_production`, `farm_performance`, `plot_productivity`, `cultivation_profitability`, `inventory_consumption`, `labour_productivity`, `harvest_comparison`, `monthly_sales`, `monthly_expenses`, `supplier_performance`, `customer_performance`, `warehouse_performance`) |
| `GET /api/analytics/export` | Authenticated org member (permission-masked) | Download filtered analytics report as `csv`, `excel` (`.xls` multi-sheet workbook), or `pdf` (`%PDF-1.4`) |
