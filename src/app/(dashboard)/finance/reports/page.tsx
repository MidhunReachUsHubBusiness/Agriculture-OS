import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { FinanceReportsView } from "@/modules/finance/components/finance-reports-view";
import { resolveFinancePageContext } from "@/modules/finance/services/finance-page-guard";
import { getFinanceReportsSummary } from "@/modules/finance/services/finance.service";

export const dynamic = "force-dynamic";

export default async function FinanceReportsPage() {
  const guard = await resolveFinancePageContext("finance.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/finance"
      />
    );
  }

  const summary = await getFinanceReportsSummary(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Statements & Profitability Reports"
        description="Profit & Loss, Cash Flow, Supplier AP & Customer AR balances, Crop-wise Profitability, and Monthly Financial Summaries."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Reports" },
        ]}
      />
      <FinanceReportsView summary={summary} />
    </div>
  );
}
