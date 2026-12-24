import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { listFarms } from "@/modules/farms/services/farm.service";
import { EmployeeDetailView } from "@/modules/workforce/components/employee-detail-view";
import { resolveOperationsPageContext } from "@/modules/workforce/services/workforce-page-guard";
import { getEmployeeById } from "@/modules/workforce/services/workforce.service";

export const dynamic = "force-dynamic";

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const guard = await resolveOperationsPageContext("employees.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/workforce/employees"
      />
    );
  }

  const { id } = await params;
  const [employee, farmsRes] = await Promise.all([
    getEmployeeById(guard.context, id),
    listFarms(guard.context, { limit: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={employee.fullName}
        description={`${employee.employeeCode}${employee.designation ? ` · ${employee.designation}` : ""}`}
        breadcrumbs={[
          { label: "Workforce", href: "/workforce" },
          { label: "Employees", href: "/workforce/employees" },
          { label: employee.employeeCode },
        ]}
        actions={
          <Link
            href="/workforce/employees"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="size-4" />
            Back to Employees
          </Link>
        }
      />
      <EmployeeDetailView
        initialEmployee={employee}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        canManage={hasPermission(guard.context.permissions, "employees.manage")}
      />
    </div>
  );
}
