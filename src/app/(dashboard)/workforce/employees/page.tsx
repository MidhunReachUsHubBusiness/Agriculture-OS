import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listFarms } from "@/modules/farms/services/farm.service";
import { EmployeesView } from "@/modules/workforce/components/employees-view";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";
import { listEmployees } from "@/modules/workforce/services/workforce.service";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const guard = await resolveOperationsPageContext("employees.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const [empRes, farmsRes] = await Promise.all([
    listEmployees(guard.context, { limit: 100 }),
    listFarms(guard.context, { limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Staff Directory"
        description="Manage permanent employees, seasonal workers, operators, wage rates, and farm assignments."
        breadcrumbs={[
          { label: "Workforce", href: "/workforce" },
          { label: "Employees" },
        ]}
      />
      <EmployeesView
        initialEmployees={empRes.items}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        canManage={hasPermission(guard.context.permissions, "employees.manage")}
      />
    </div>
  );
}
