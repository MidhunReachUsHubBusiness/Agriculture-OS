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
import { formatMachineryLabel } from "../constants/machinery.constants";
import type { MachineryDashboardStats } from "../services/machinery.service";

const STATUS_COLORS = ["#15803d", "#0284c7", "#d97706", "#dc2626", "#64748b"];

export function MachineryAnalyticsCharts({
  stats,
}: {
  stats: MachineryDashboardStats;
}) {
  const statusData = stats.statusBreakdown.map((s) => ({
    name: formatMachineryLabel(s.status),
    count: s.count,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Fleet Status Distribution</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {statusData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No machinery registered yet.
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
                  outerRadius={80}
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {statusData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Maintenance vs. Fuel Cost by Equipment ($)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {stats.costByEquipment.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No cost records logged yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.costByEquipment}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="equipmentName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="maintenanceCost"
                  name="Maintenance"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="fuelCost"
                  name="Fuel"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
