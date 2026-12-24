# Project Architecture

## Architectural Style

AgriCore ERP uses a **Modular Monolithic Architecture** inside a single Next.js App Router application. Next.js handles both frontend rendering (Server and Client Components) and backend execution (Route Handlers, Server Actions, database access, and validation) without any separate Express or Django service.

## Directory Layout

```text
src/
  app/
    (auth)/
      layout.tsx            # Centered auth route shell
      login/page.tsx        # Phase 0 validated login UI placeholder
    (dashboard)/
      layout.tsx            # Responsive ERP workspace shell
      dashboard/
        page.tsx            # Phase 0 platform readiness overview
        loading.tsx         # Streaming skeleton fallback
        error.tsx           # Segment error boundary
    api/
      health/route.ts       # System & MongoDB readiness endpoint
    layout.tsx              # Root layout, fonts, TooltipProvider, Toaster
    page.tsx                # Public landing page
    not-found.tsx           # 404 route fallback
    error.tsx               # App error boundary
    global-error.tsx        # Root document error boundary
  components/
    ui/                     # shadcn/ui primitives (Base UI + Tailwind v4)
    layout/                 # AppSidebar, AppNavbar, DashboardShell, PageHeader, AppBreadcrumb, MainContainer
    shared/                 # DataTable, FormModal, ConfirmDialog, FormFieldWrapper, StatCard, Loading/Empty/Error states
  modules/                  # Isolated business module boundaries (populated in Phases 1–7)
    auth/
    organizations/
    farms/
    crops/
    cultivation/
    inventory/
    employees/
    harvest/
    sales/
    finance/
  lib/
    db/                     # Mongoose connection cache, transaction helper, base tenant schema factories
    auth/                   # RBAC role matrix, permissions, and server-side TenantContext guards
    validations/            # Shared Zod validation primitives
    utils/                  # Error hierarchy, API response wrappers, pagination, formatting
    env.ts                  # Zod-validated server environment configuration
    utils.ts                # shadcn `cn` helper export
  models/                   # Central model convention exports
  services/                 # Cross-cutting server services (e.g. health.service.ts)
  hooks/                    # Client hooks (useDebounce, useIsMobile)
  types/                    # Shared TypeScript contracts
  constants/                # Application configuration and navigation registry
  __tests__/                # Vitest unit tests
```

## Layering & Separation of Concerns

1. **Presentation Layer (`src/app/`, `src/components/`)**:
   - Server Components load server state through `src/services/` or `src/modules/<domain>/services/`.
   - Client Components handle interactivity, React Hook Form state, TanStack Table rendering, and modals.
   - Database queries and Mongoose models are **never** imported inside React Client Components.
2. **API / Transport Layer (`src/app/api/`)**:
   - Thin Route Handlers parse request inputs with Zod, construct `TenantContext`, call domain services, and return standardized envelopes via `apiOk` / `apiCreated` / `handleApiError`.
3. **Domain Module Layer (`src/modules/<domain>/`)**:
   - Each business module owns its `models/`, `schemas/`, `services/`, `components/`, `types/`, and `utils/`.
4. **Core Infrastructure (`src/lib/`)**:
   - Centralizes MongoDB connections, transactions, RBAC matrices, tenant query guards, Zod primitives, and typed errors.

## Multi-Tenant Isolation Model

- Every organization-owned record stores an immutable `organizationId` referencing `Organization`.
- Server-side `buildTenantContext()` extracts `organizationId` strictly from the authenticated server session—never from client-supplied body fields or query params.
- `withTenantFilter(organizationId, filter)` injects `{ organizationId, deletedAt: null }` into queries, and `assertRecordBelongsToTenant()` validates ownership on single-document reads/updates.
