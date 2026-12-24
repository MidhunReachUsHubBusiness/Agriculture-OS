import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  DollarSign,
  Landmark,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { FinanceAnalyticsCharts } from "@/modules/finance/components/finance-analytics-charts";
import { resolveFinancePageContext } from "@/modules/finance/services/finance-page-guard";
import { getFinanceReportsSummary } from "@/modules/finance/services/finance.service";

export const dynamic = "force-dynamic";

export default async function FinanceDashboardPage() {
  const guard = await resolveFinancePageContext("finance.view");
  if (!guard.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${guard.missingPermission}`}
        backHref="/dashboard"
      />
    );
  }

  const summary = await getFinanceReportsSummary(guard.context);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Accounting Dashboard"
        description="Consolidated cash & bank balances, accounts payable/receivable, P&L, cash flow, and cultivation profitability."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Finance" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/finance/costing"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Cultivation Costing
            </Link>
            <Link
              href="/finance/reports"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Financial Reports
            </Link>
            <Link
              href="/finance/transactions"
              className={buttonVariants({ size: "sm" })}
            >
              Accounts & Transactions
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Cash & Bank Balance"
          value={`$${(summary.totalCashBalance + summary.totalBankBalance).toLocaleString()}`}
          subtitle={`Cash: $${summary.totalCashBalance.toLocaleString()} · Bank: $${summary.totalBankBalance.toLocaleString()}`}
          icon={Landmark}
        />
        <StatCard
          title="Net Profit (P&L)"
          value={`$${summary.netProfit.toLocaleString()}`}
          subtitle={`Rev: $${summary.totalRevenue.toLocaleString()} · Exp: $${summary.totalExpenses.toLocaleString()}`}
          icon={DollarSign}
        />
        <StatCard
          title="Accounts Receivable (AR)"
          value={`$${summary.totalAccountsReceivable.toLocaleString()}`}
          subtitle={`${summary.outstandingCustomers.length} customer(s) with balance`}
          icon={ArrowDownLeft}
        />
        <StatCard
          title="Accounts Payable (AP)"
          value={`$${summary.totalAccountsPayable.toLocaleString()}`}
          subtitle={`${summary.outstandingSuppliers.length} supplier(s) owed`}
          icon={ArrowUpRight}
        />
      </div>

      <FinanceAnalyticsCharts summary={summary} />
    </div>
  );
}
