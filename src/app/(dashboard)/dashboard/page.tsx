import Link from "next/link";
import {
  CheckCircle2,
  Database,
  HardDrive,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ModuleReadinessTable,
  type PlatformModuleRow,
} from "@/components/shared/module-readiness-table";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getSystemHealth } from "@/services/health.service";

export const dynamic = "force-dynamic";

const MODULE_ARCHITECTURE_ROWS: PlatformModuleRow[] = [
  {
    moduleName: "Database & Tenant Core",
    folder: "src/lib/db/",
    targetPhase: "Phase 0",
    status: "Foundation Ready",
    responsibility: "Mongoose connection cache, transactions, organizationId schemas & indexes",
  },
  {
    moduleName: "RBAC & Tenant Guards",
    folder: "src/lib/auth/",
    targetPhase: "Phase 0 / Phase 1",
    status: "Foundation Ready",
    responsibility: "Role permission matrix and strict organizationId query filters",
  },
  {
    moduleName: "Authentication & Users",
    folder: "src/modules/auth/",
    targetPhase: "Phase 1",
    status: "Planned",
    responsibility: "Auth.js credentials, password hashing, user accounts, and audit logs",
  },
  {
    moduleName: "Organizations",
    folder: "src/modules/organizations/",
    targetPhase: "Phase 1–2",
    status: "Planned",
    responsibility: "Tenant registration, settings, and workspace lifecycle",
  },
  {
    moduleName: "Farms & Land Plots",
    folder: "src/modules/farms/",
    targetPhase: "Phase 2",
    status: "Planned",
    responsibility: "Farm estates, plot mapping, acreage constraints, soil & irrigation metadata",
  },
  {
    moduleName: "Crops & Cultivation",
    folder: "src/modules/crops/",
    targetPhase: "Phase 3",
    status: "Planned",
    responsibility: "Crop catalog, seasonal cultivation cycles, and field activity logs",
  },
  {
    moduleName: "Workforce & Inventory",
    folder: "src/modules/inventory/",
    targetPhase: "Phase 4",
    status: "Planned",
    responsibility: "Employees, suppliers, agricultural inputs, and stock ledgers",
  },
  {
    moduleName: "Harvest & Warehouses",
    folder: "src/modules/harvest/",
    targetPhase: "Phase 5",
    status: "Planned",
    responsibility: "Procurement GRNs, harvest grading, and warehouse batch storage",
  },
  {
    moduleName: "Sales & Finance",
    folder: "src/modules/finance/",
    targetPhase: "Phases 6–7",
    status: "Planned",
    responsibility: "Customers, sales fulfillment, AP/AR ledgers, and analytics",
  },
];

export default async function DashboardPlaceholderPage() {
  const health = await getSystemHealth();

  const dbLabel = !health.database.configured
    ? "Awaiting URI"
    : health.database.connected
      ? "Connected"
      : "Connection Error";

  const dbSubtitle = !health.database.configured
    ? "Add MONGODB_URI in .env.local to connect Atlas"
    : health.database.connected
      ? `Ping ${health.database.latencyMs}ms via Mongoose`
      : health.database.message;

  return (
    <div className="space-y-6">
      <PageHeader
        title="ERP Platform Overview"
        description="Phase 0 foundation shell verifying layout responsiveness, environment validation, database readiness, and modular boundaries."
        badge="Phase 0 Placeholder"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dashboard" },
        ]}
        actions={
          <Link
            href="/api/health"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Inspect Health JSON
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="MongoDB Atlas"
          value={dbLabel}
          subtitle={dbSubtitle}
          badge={health.database.connected ? "Live" : "Config"}
          icon={Database}
        />
        <StatCard
          title="Tenant Guardrails"
          value="Enforced"
          subtitle="Schema organizationId & index conventions active"
          badge="Core"
          icon={ShieldCheck}
        />
        <StatCard
          title="Object Storage"
          value={health.storage.configured ? "Configured" : "Pending"}
          subtitle="S3 / Cloudinary credentials optional in Phase 0"
          badge="Adapter"
          icon={HardDrive}
        />
        <StatCard
          title="Business Modules"
          value="0 Active"
          subtitle="Domain logic begins in Phase 1 upon approval"
          badge="Phase 0"
          icon={Layers}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Modular Monolith Registry
                </CardTitle>
                <CardDescription>
                  Interactive TanStack Table foundation previewing module boundaries
                  and phase sequencing.
                </CardDescription>
              </div>
              <Badge variant="secondary">TanStack Table v8</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ModuleReadinessTable data={MODULE_ARCHITECTURE_ROWS} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Phase 0 Verification</CardTitle>
              <CardDescription>
                Core capabilities verified in this foundation release.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                "Next.js App Router + TypeScript strict mode",
                "Tailwind CSS v4 + shadcn/ui component primitives",
                "Zod environment & API input validation helpers",
                "Mongoose connection singleton & transaction helper",
                "Responsive sidebar, navbar, breadcrumb & modals",
              ].map((item) => (
                <div key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">{item}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <EmptyState
            title="No operational records yet"
            description="Business modules (farms, crops, inventory, harvest, sales, and finance) are intentionally excluded from Phase 0 so the foundation remains clean and unpolluted."
          />
        </div>
      </div>
    </div>
  );
}
