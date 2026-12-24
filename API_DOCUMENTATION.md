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
