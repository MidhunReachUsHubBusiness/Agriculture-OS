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
