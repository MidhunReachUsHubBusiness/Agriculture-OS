import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { hasPermission } from "@/lib/auth/permissions";
import { listCultivationCycles } from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { FinanceTransactionsView } from "@/modules/finance/components/finance-transactions-view";
import { resolveFinancePageContext } from "@/modules/finance/services/finance-page-guard";
import {
  listExpenseCategories,
  listFinanceAccounts,
  listFinancialTransactions,
} from "@/modules/finance/services/finance.service";

export const dynamic = "force-dynamic";

export default async function FinanceTransactionsPage() {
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

  const [accounts, categories, transactions, farmsRes, cyclesRes] =
    await Promise.all([
      listFinanceAccounts(guard.context),
      listExpenseCategories(guard.context),
      listFinancialTransactions(guard.context),
      hasPermission(guard.context.permissions, "farms.view")
        ? listFarms(guard.context, { limit: 100 })
        : Promise.resolve({ items: [] }),
      hasPermission(guard.context.permissions, "cultivation.view")
        ? listCultivationCycles(guard.context, { limit: 100 })
        : Promise.resolve({ items: [] }),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts, Income & Expense Transactions"
        description="Manage cash/bank accounts, expense categories, internal fund transfers, and auditable financial ledger entries."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Accounts & Transactions" },
        ]}
      />
      <FinanceTransactionsView
        initialAccounts={accounts}
        initialCategories={categories}
        initialTransactions={transactions}
        farms={farmsRes.items.map((f) => ({ id: f.id, name: f.name }))}
        cycles={cyclesRes.items.map((c) => ({ id: c.id, name: c.name }))}
        canManage={hasPermission(guard.context.permissions, "finance.manage")}
      />
    </div>
  );
}
