"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyticsSummaryDTO } from "../services/analytics.service";

const CHART_COLORS = [
  "#166534",
  "#15803d",
  "#22c55e",
  "#84cc16",
  "#0f766e",
  "#d97706",
];

export function AnalyticsChartsGrid({
  summary,
}: {
  summary: AnalyticsSummaryDTO;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Monthly Sales vs Expenses
          </CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          {summary.monthlyCashTrend.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No financial trend records for the selected filters.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.monthlyCashTrend}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="sales"
                  name="Sales ($)"
                  stroke="#166534"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses ($)"
                  stroke="#b45309"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net ($)"
                  stroke="#0f766e"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Crop-wise Production (Expected vs Actual kg)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          {summary.cropProduction.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No harvest production records match the selected filters.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.cropProduction}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                <XAxis dataKey="cropName" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="expectedYieldKg"
                  name="Expected (kg)"
                  fill="#86efac"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="actualYieldKg"
                  name="Actual (kg)"
                  fill="#166534"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Farm-wise Harvest Output (kg)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          {summary.farmPerformance.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No farm performance data available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.farmPerformance}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                <XAxis dataKey="farmName" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar
                  dataKey="harvestKg"
                  name="Net Harvest (kg)"
                  fill="#15803d"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Inventory Consumption by Category ($)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          {summary.inventoryConsumption.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No inventory consumption transactions recorded.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.inventoryConsumption}
                  dataKey="totalValue"
                  nameKey="categoryType"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                >
                  {summary.inventoryConsumption.map((entry, idx) => (
                    <Cell
                      key={entry.categoryType}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
