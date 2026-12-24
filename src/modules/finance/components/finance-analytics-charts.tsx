"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FinanceReportsSummary } from "../services/finance.service";

export function FinanceAnalyticsCharts({
  summary,
}: {
  summary: FinanceReportsSummary;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Monthly Income vs. Expenses ($)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {summary.monthlySummaries.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No financial activity recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.monthlySummaries}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="income" name="Income" fill="#15803d" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Profitability by Farm ($)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {summary.farmProfitability.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No farm cost/revenue allocations yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.farmProfitability}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalRevenue" name="Revenue" fill="#0284c7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalCost" name="Cost" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Profit" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
