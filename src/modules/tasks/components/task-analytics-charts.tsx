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
import { formatTaskLabel } from "../constants/task.constants";
import type { TaskDashboardStats } from "../services/task.service";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function TasksByStatusChart({
  data,
}: {
  data: TaskDashboardStats["byStatus"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatTaskLabel(d.status),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tasks by Workflow Status</CardTitle>
        <CardDescription>
          Live distribution from draft and assignment through worker submission and verification.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No operational tasks yet"
            description="Create field tasks to track assignment, execution progress, and verification."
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
                  name="Tasks"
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

export function TasksByPriorityChart({
  data,
}: {
  data: TaskDashboardStats["byPriority"];
}) {
  const formatted = data.map((d) => ({
    ...d,
    label: formatTaskLabel(d.priority),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Workload by Priority</CardTitle>
        <CardDescription>
          Operational urgency mix across urgent, high, medium, and low tasks.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formatted.length === 0 ? (
          <EmptyState
            title="No priority distribution yet"
            description="Schedule operational tasks to visualize workload urgency."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={formatted}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={3}
                >
                  {formatted.map((entry, idx) => (
                    <Cell
                      key={entry.priority}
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

export function TeamProductivityChart({
  data,
}: {
  data: TaskDashboardStats["teamProductivity"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Team Task Execution & Verification</CardTitle>
        <CardDescription>
          Per-assignee distribution across assigned, active, awaiting verification, and verified work.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <EmptyState
            title="No team assignments yet"
            description="Assign field tasks to team members to monitor workload and verification throughput."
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
                  dataKey="name"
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
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="assigned"
                  name="Assigned"
                  stackId="a"
                  fill="var(--chart-3)"
                />
                <Bar
                  dataKey="inProgress"
                  name="In Progress"
                  stackId="a"
                  fill="var(--chart-2)"
                />
                <Bar
                  dataKey="completed"
                  name="Awaiting Review"
                  stackId="a"
                  fill="var(--chart-4)"
                />
                <Bar
                  dataKey="verified"
                  name="Verified"
                  stackId="a"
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
