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
      dashboard/                  # Workspace overview
      organizations/              # /organizations/new, /organizations/select
      settings/                   # /settings/organization, /users, /roles, /invitations, /audit-logs
      profile/                    # /profile
      farms/                      # Phase 2 UI: /farms, /list, /new, /[id], /plots, /plots/new, /plots/[id], /soil-records, /water-sources, /reports
    api/
      auth/                       # Auth.js + register + forgot/reset password
      organizations/              # Multi-org CRUD & switching
      memberships/, roles/, invitations/, audit-logs/, profile/
      farms/, plots/, soil-records/, water-sources/, land-documents/
      uploads/logo/, uploads/land-asset/
      health/
  modules/
    auth/                         # UserModel, AuditLogModel, auth/audit services, crypto helpers, ProfileSettingsView
    organizations/                # OrganizationModel, RoleModel, MembershipModel, InvitationModel, services, UI views
    farms/                        # FarmModel, PlotModel, SoilRecordModel, WaterSourceModel, LandDocumentModel, services, schemas, utils, UI views & charts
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
