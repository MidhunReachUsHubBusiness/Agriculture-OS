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
import { formatWorkforceLabel } from "../constants/workforce.constants";
import type { WorkforceDashboardStats } from "../services/workforce.service";

const PIE_COLORS = [
  "#15803d",
  "#22c55e",
  "#0284c7",
  "#d97706",
  "#7c3aed",
  "#0d9488",
  "#64748b",
];

export function WorkforceAnalyticsCharts({
  stats,
}: {
  stats: WorkforceDashboardStats;
}) {
  const deptData = stats.headcountByDepartment.map((d) => ({
    name: formatWorkforceLabel(d.department),
    count: d.count,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Headcount by Department</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {deptData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No employees registered yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={deptData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {deptData.map((entry, idx) => (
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

      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Labour Cost by Farm ($)</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {stats.labourByFarm.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No wage records logged yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.labourByFarm}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="farmName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalCost" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Labour Cost by Cultivation Cycle ($)
          </CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {stats.labourByCycle.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No cycle-linked labour logs yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.labourByCycle}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="cycleName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalCost" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
