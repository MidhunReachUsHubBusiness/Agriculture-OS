"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatInventoryLabel } from "../constants/inventory.constants";
import type { InventoryDashboardStats } from "../services/inventory.service";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function ValuationByGroupChart({
  data,
}: {
  data: InventoryDashboardStats["valuationByGroup"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatInventoryLabel(d.itemGroup),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Inventory Valuation by Group</CardTitle>
        <CardDescription>
          Stock value across seeds, fertilizers, pesticides, chemicals, tools, parts, packaging, and produce.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No inventory valuation yet"
            description="Register items and post goods receipts or stock-in movements to see inventory value."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={formatted}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="valuation"
                  name="Stock Value"
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ValuationByWarehouseChart({
  data,
}: {
  data: InventoryDashboardStats["valuationByWarehouse"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Valuation by Warehouse</CardTitle>
        <CardDescription>
          Distribution of stocked batch value across storage locations.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <EmptyState
            title="No stocked warehouses yet"
            description="Allocate stock to warehouses via goods receipts or transfers."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="valuation"
                  nameKey="warehouseName"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={3}
                >
                  {data.map((entry, idx) => (
                    <Cell
                      key={entry.warehouseName}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function MovementsByTypeChart({
  data,
}: {
  data: InventoryDashboardStats["recentMovementsByType"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatInventoryLabel(d.transactionType),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Stock Movement Activity</CardTitle>
        <CardDescription>
          Ledger transaction frequency across receipts, transfers, adjustments, and cultivation consumption.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No stock movements recorded yet"
            description="All stock-ins, stock-outs, transfers, and cultivation usages are tracked here."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={formatted}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Transactions"
                  fill="var(--chart-2)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
