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
import type { CultivationDashboardStats } from "../services/cultivation.service";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AreaByCropChart({
  data,
}: {
  data: CultivationDashboardStats["areaByCrop"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cultivated Area by Crop (ha)</CardTitle>
        <CardDescription>
          Hectares allocated across all scheduled, active, and completed cycles.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <EmptyState
            title="No cultivation data yet"
            description="Create cultivation cycles to visualize crop footprint across farms."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="cropName"
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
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
                  dataKey="hectares"
                  name="Area (ha)"
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="cycles"
                  name="Cycles"
                  fill="var(--chart-3)"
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

export function AreaByCategoryChart({
  data,
}: {
  data: CultivationDashboardStats["areaByCategory"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatLabel(d.category),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Cultivated Footprint by Category
        </CardTitle>
        <CardDescription>
          Portfolio mix across cereals, vegetables, fruits, pulses, and other categories.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No crop category footprint"
            description="Plan cycles across crop categories to monitor diversification."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={formatted}
                  dataKey="hectares"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={3}
                >
                  {formatted.map((entry, idx) => (
                    <Cell
                      key={entry.category}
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

export function CycleStatusChart({
  data,
}: {
  data: CultivationDashboardStats["cyclesByStatus"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatLabel(d.status),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cultivation Cycle Status</CardTitle>
        <CardDescription>
          Distribution of planned, active, harvest-ready, and completed cycles.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No cycles scheduled"
            description="Schedule your first cultivation cycle to track operational status."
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
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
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
                  dataKey="count"
                  name="Cycle Count"
                  fill="var(--chart-2)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="hectares"
                  name="Area (ha)"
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

export function ActivitiesByTypeChart({
  data,
}: {
  data: CultivationDashboardStats["activitiesByType"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatLabel(d.activityType),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Field Activities Logged</CardTitle>
        <CardDescription>
          Breakdown of planting, nutrition, irrigation, pest, disease, and growth records.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No field activities logged"
            description="Record planting, irrigation, fertilization, and scouting events in active cycles."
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
                  name="Logged Events"
                  fill="var(--chart-4)"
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
