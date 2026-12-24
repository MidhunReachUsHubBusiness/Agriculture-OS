import {
  Building2,
  KeyRound,
  Landmark,
  Mail,
  MapPin,
  Package,
  Sprout,
  Users,
  Wheat,
} from "lucide-react";
import { StatCard } from "@/components/shared/stat-card";
import type { AuthSessionUser } from "@/lib/auth/types";
import { buildTenantContext } from "@/lib/auth/tenant-context";
import { getExecutiveKpiSnapshot } from "@/modules/analytics/services/analytics.service";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { RoleModel } from "@/modules/organizations/models/role.model";
import { InvitationModel } from "@/modules/organizations/models/invitation.model";
import type { UserOrganizationSummary } from "@/modules/organizations/services/organization.service";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db";

export async function DashboardMetrics({
  sessionUser,
  organizations,
}: {
  sessionUser: AuthSessionUser;
  organizations: UserOrganizationSummary[];
}) {
  await connectToDatabase();
  const orgObjectId = new Types.ObjectId(sessionUser.activeOrganizationId!);

  const tenantContext = buildTenantContext(sessionUser);
  const [memberCount, roleCount, pendingInvitesCount, kpis] =
    await Promise.all([
      MembershipModel.countDocuments({
        organizationId: orgObjectId,
        status: "active",
        deletedAt: null,
      }),
      RoleModel.countDocuments({
        organizationId: orgObjectId,
        deletedAt: null,
      }),
      InvitationModel.countDocuments({
        organizationId: orgObjectId,
        status: "pending",
        deletedAt: null,
      }),
      getExecutiveKpiSnapshot(tenantContext),
    ]);
  const fmtMoney = (value: number | null) =>
    value === null
      ? "Restricted"
      : `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Farms / Plots"
          value={
            kpis.totalFarms !== null && kpis.totalPlots !== null
              ? `${kpis.totalFarms} / ${kpis.totalPlots}`
              : "Restricted"
          }
          subtitle={
            kpis.totalLandAreaHectares !== null
              ? `${kpis.totalLandAreaHectares.toLocaleString()} ha total area`
              : "farms.view required"
          }
          icon={MapPin}
        />
        <StatCard
          title="Active Cycles"
          value={kpis.activeCultivationCycles ?? "Restricted"}
          subtitle={
            kpis.activeCrops !== null
              ? `${kpis.activeCrops} active crops`
              : "cultivation.view required"
          }
          icon={Sprout}
        />
        <StatCard
          title="Harvest Yield"
          value={
            kpis.actualProductionKg !== null
              ? `${kpis.actualProductionKg.toLocaleString()} kg`
              : "Restricted"
          }
          subtitle={
            kpis.expectedProductionKg !== null
              ? `Expected: ${kpis.expectedProductionKg.toLocaleString()} kg`
              : "harvest.view required"
          }
          icon={Wheat}
        />
        <StatCard
          title="Inventory Value"
          value={fmtMoney(kpis.totalInventoryValue)}
          subtitle={
            kpis.totalEmployees !== null
              ? `${kpis.totalEmployees} active employees`
              : "On-hand valuation"
          }
          icon={Package}
        />
        <StatCard
          title="Net Profitability"
          value={fmtMoney(kpis.overallProfitability)}
          subtitle={
            kpis.totalSales !== null && kpis.totalExpenses !== null
              ? `Sales ${fmtMoney(kpis.totalSales)} | Exp ${fmtMoney(kpis.totalExpenses)}`
              : "finance.view required"
          }
          icon={Landmark}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Workspace"
          value={sessionUser.activeOrganizationName ?? "—"}
          subtitle={`${organizations.length} total membership(s)`}
          badge="Tenant"
          icon={Building2}
        />
        <StatCard
          title="Your Permissions"
          value={sessionUser.permissions.length}
          subtitle={`Assigned role: ${sessionUser.activeRoleName ?? "—"}`}
          badge="RBAC"
          icon={KeyRound}
        />
        <StatCard
          title="Active Members"
          value={memberCount}
          subtitle="Active users inside this organization"
          badge="Team"
          icon={Users}
        />
        <StatCard
          title="Roles & Invitations"
          value={`${roleCount} / ${pendingInvitesCount}`}
          subtitle="Configured roles / pending invites"
          badge="Access"
          icon={Mail}
        />
      </div>
    </>
  );
}

export function DashboardMetricsFallback() {
  return (
    <div className="space-y-4" aria-label="Loading dashboard metrics">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-xl border bg-card"
          />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl border bg-card"
          />
        ))}
      </div>
    </div>
  );
}
