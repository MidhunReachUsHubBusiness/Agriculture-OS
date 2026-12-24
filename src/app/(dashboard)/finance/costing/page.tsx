import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { FinanceCostingView } from "@/modules/finance/components/finance-costing-view";
import { resolveFinancePageContext } from "@/modules/finance/services/finance-page-guard";
import { getFinanceReportsSummary } from "@/modules/finance/services/finance.service";

export const dynamic = "force-dynamic";

export default async function FinanceCostingPage() {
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
        title="Cultivation Costing & Unit Economics"
        description="Cost breakdowns across seeds, fertilizers, pesticides, labour, machinery, fuel, and irrigation — with cost per hectare, cost per kg, and profitability."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Cultivation Costing" },
        ]}
      />
      <FinanceCostingView rows={summary.cultivationCosts} />
    </div>
  );
}
