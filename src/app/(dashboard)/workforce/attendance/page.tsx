import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { AttendanceLeavesView } from "@/modules/workforce/components/attendance-leaves-view";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";
import {
  listAttendanceRecords,
  listEmployees,
  listLeaveRecords,
} from "@/modules/workforce/services/workforce.service";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const guard = await resolveOperationsPageContext("employees.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/workforce"
      />
    );
  }

  const [attRes, leavesRes, empRes, farmsRes, cyclesRes] = await Promise.all([
    listAttendanceRecords(guard.context, { limit: 100 }),
    listLeaveRecords(guard.context, { limit: 100 }),
    listEmployees(guard.context, { limit: 100 }),
    listFarms(guard.context, { limit: 100 }),
    listCultivationCycles(guard.context, { limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance, Overtime & Leave Management"
        description="Track daily check-ins, check-outs, audited attendance corrections, overtime hours, and leave approvals."
        breadcrumbs={[
          { label: "Workforce", href: "/workforce" },
          { label: "Attendance & Leaves" },
        ]}
      />
      <AttendanceLeavesView
        initialAttendance={attRes.items}
        initialLeaves={leavesRes.items}
        employees={empRes.items}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        canManage={hasPermission(guard.context.permissions, "employees.manage")}
      />
    </div>
  );
}
