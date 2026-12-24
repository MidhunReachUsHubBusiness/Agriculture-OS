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
import { formatHarvestLabel } from "../constants/harvest.constants";
import type { HarvestDashboardStats } from "../services/harvest.service";

const PIE_COLORS = [
  "#d97706",
  "#dc2626",
  "#0284c7",
  "#7c3aed",
  "#15803d",
  "#64748b",
];

export function HarvestAnalyticsCharts({
  stats,
}: {
  stats: HarvestDashboardStats;
}) {
  const wasteData = stats.wastageByCause.map((w) => ({
    name: formatHarvestLabel(w.cause),
    quantityKg: w.quantityKg,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Expected vs. Actual Yield by Crop (kg)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {stats.productionByCrop.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No harvest records logged yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.productionByCrop}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="cropName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="expectedKg"
                  name="Expected"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="actualKg"
                  name="Actual"
                  fill="#15803d"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Plot Production & Field Loss (kg)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {stats.productionByPlot.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No plot-level production yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.productionByPlot}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="plotName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="netYieldKg"
                  name="Net Yield"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="lossKg"
                  name="Field Loss"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Post-Harvest Wastage by Cause (kg)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {wasteData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No post-harvest wastage recorded.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={wasteData}
                  dataKey="quantityKg"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  label={({ name, value }) => `${name} (${value}kg)`}
                >
                  {wasteData.map((entry, idx) => (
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
