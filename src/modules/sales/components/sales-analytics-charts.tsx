"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSalesLabel } from "../constants/sales.constants";
import type { SalesDashboardStats } from "../services/sales.service";

const PIE_COLORS = ["#15803d", "#0284c7", "#d97706", "#7c3aed", "#dc2626", "#64748b"];

export function SalesAnalyticsCharts({
  stats,
}: {
  stats: SalesDashboardStats;
}) {
  const statusData = stats.ordersByStatus.map((s) => ({
    name: formatSalesLabel(s.status),
    count: s.count,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Revenue by Customer ($)</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {stats.revenueByCustomer.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No sales orders recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.revenueByCustomer}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="customerName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sales Orders by Status</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {statusData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No order status distribution yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {statusData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
