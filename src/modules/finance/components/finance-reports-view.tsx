import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FinanceReportsSummary } from "../services/finance.service";

export function FinanceReportsView({
  summary,
}: {
  summary: FinanceReportsSummary;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profit & Loss (P&L) Statement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Invoiced Sales Revenue</span>
              <span className="font-medium">${summary.invoicedSalesRevenue.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Other Operating Income</span>
              <span className="font-medium">${summary.otherOperatingIncome.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-semibold">
              <span>Total Revenue</span>
              <span className="text-emerald-700">${summary.totalRevenue.toLocaleString()}</span>
            </div>
            <div className="flex justify-between pt-2">
              <span>Seeds, Fertilizers & Pesticides</span>
              <span>${summary.seedsAndInputsExpense.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Labour & Wages</span>
              <span>${summary.labourExpense.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Machinery Maintenance & Fuel</span>
              <span>${summary.machineryAndFuelExpense.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Other Operational Expenses</span>
              <span>${summary.otherOperatingExpense.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-semibold">
              <span>Total Expenses</span>
              <span className="text-destructive">${summary.totalExpenses.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>Net Profit / (Loss)</span>
              <span className={summary.netProfit >= 0 ? "text-emerald-700" : "text-destructive"}>
                ${summary.netProfit.toLocaleString()}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cash Flow Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Customer Receipts (Sales Payments)</span>
              <span className="font-medium">${summary.customerReceiptsCashIn.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Direct Manual Income</span>
              <span className="font-medium">${summary.manualIncomeCashIn.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-semibold">
              <span>Total Cash Inflows</span>
              <span className="text-emerald-700">${summary.totalCashInflow.toLocaleString()}</span>
            </div>
            <div className="flex justify-between pt-2">
              <span>Supplier Payments (Purchasing)</span>
              <span>${summary.supplierPaymentsCashOut.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Paid Labour & Wages</span>
              <span>${summary.wagesPaidCashOut.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Direct Manual Expenses</span>
              <span>${summary.manualExpenseCashOut.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-semibold">
              <span>Total Cash Outflows</span>
              <span className="text-destructive">${summary.totalCashOutflow.toLocaleString()}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>Net Cash Flow</span>
              <span className={summary.netCashFlow >= 0 ? "text-emerald-700" : "text-destructive"}>
                ${summary.netCashFlow.toLocaleString()}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Outstanding Supplier Balances (AP: ${summary.totalAccountsPayable.toLocaleString()})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {summary.outstandingSuppliers.length === 0 ? (
              <p className="text-muted-foreground">All suppliers are settled.</p>
            ) : (
              summary.outstandingSuppliers.map((s) => (
                <div key={s.id} className="flex justify-between border-b pb-1.5 last:border-0">
                  <span>
                    {s.name} <span className="text-xs text-muted-foreground">({s.code})</span>
                  </span>
                  <span className="font-semibold text-destructive">
                    ${s.outstandingBalance.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Outstanding Customer Balances (AR: ${summary.totalAccountsReceivable.toLocaleString()})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {summary.outstandingCustomers.length === 0 ? (
              <p className="text-muted-foreground">All customer invoices are settled.</p>
            ) : (
              summary.outstandingCustomers.map((c) => (
                <div key={c.id} className="flex justify-between border-b pb-1.5 last:border-0">
                  <span>
                    {c.name} <span className="text-xs text-muted-foreground">({c.code})</span>
                  </span>
                  <span className="font-semibold text-amber-700">
                    ${c.outstandingBalance.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Crop-Wise Profitability</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {summary.cropProfitability.length === 0 ? (
              <p className="text-muted-foreground">No crop profitability data yet.</p>
            ) : (
              summary.cropProfitability.map((r) => (
                <div key={r.id} className="flex justify-between border-b pb-1.5 last:border-0">
                  <span>
                    {r.name}{" "}
                    <span className="text-xs text-muted-foreground">
                      (Rev ${r.totalRevenue.toLocaleString()} · Cost ${r.totalCost.toLocaleString()})
                    </span>
                  </span>
                  <span className={r.profit >= 0 ? "font-semibold text-emerald-700" : "font-semibold text-destructive"}>
                    {r.profit >= 0 ? "+" : ""}${r.profit.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monthly Financial Summaries</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-muted/40 text-left uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Month</th>
                    <th className="px-3 py-2 text-right">Income</th>
                    <th className="px-3 py-2 text-right">Expenses</th>
                    <th className="px-3 py-2 text-right">Net Profit</th>
                    <th className="px-3 py-2 text-right">Cash Flow</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.monthlySummaries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">
                        No monthly entries yet.
                      </td>
                    </tr>
                  ) : (
                    summary.monthlySummaries.map((m) => (
                      <tr key={m.month}>
                        <td className="px-3 py-2 font-mono">{m.month}</td>
                        <td className="px-3 py-2 text-right">${m.income.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right">${m.expenses.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right font-semibold">${m.netProfit.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right">${m.netCashFlow.toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
