"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { FarmDashboardStats, FarmDTO } from "../services/farm.service";
import {
  FarmCapacityChart,
  PlotStatusChart,
  SoilDistributionChart,
} from "./farm-analytics-charts";

export function FarmReportsView({
  stats,
  farms,
}: {
  stats: FarmDashboardStats;
  farms: FarmDTO[];
}) {
  const handleExportCsv = () => {
    const header = [
      "Code",
      "Farm Name",
      "Type",
      "Status",
      "Total Hectares",
      "Allocated Plot Hectares",
      "Remaining Hectares",
      "Plot Count",
      "Manager",
      "Ownership",
    ];

    const rows = farms.map((f) => [
      f.code,
      f.name,
      f.farmType,
      f.status,
      String(f.totalAreaHectares),
      String(f.allocatedPlotHectares),
      String(f.remainingHectares),
      String(f.plotCount),
      f.managerName ?? "Unassigned",
      f.ownership.type,
    ]);

    const csvContent = [header, ...rows]
      .map((line) =>
        line.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "farm-land-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={handleExportCsv}>
          <Download className="size-4" />
          Export Farm Capacity CSV
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <FarmCapacityChart data={stats.farmCapacityComparison} />
        <PlotStatusChart data={stats.plotStatusBreakdown} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SoilDistributionChart data={stats.soilTypeBreakdown} />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Land Ownership & Water Infrastructure Summary
            </CardTitle>
            <CardDescription>
              Breakdown of farm tenure types and water source readiness.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ownership Breakdown
              </p>
              {stats.ownershipBreakdown.length === 0 ? (
                <p className="text-xs text-muted-foreground">No farms yet.</p>
              ) : (
                stats.ownershipBreakdown.map((item) => (
                  <div
                    key={item.type}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="capitalize">{item.type}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.count} farms ·{" "}
                      <strong className="text-foreground">
                        {item.hectares} ha
                      </strong>
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Water Source Readiness
              </p>
              {stats.waterStatusBreakdown.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No water sources recorded.
                </p>
              ) : (
                stats.waterStatusBreakdown.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="capitalize">{item.status}</span>
                    <Badge variant="secondary">{item.count}</Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Farm Capacity & Utilization Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Farm</TableHead>
                <TableHead>Manager</TableHead>
                <TableHead>Plots</TableHead>
                <TableHead>Total Area</TableHead>
                <TableHead>Allocated</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead>Ownership</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {farms.map((farm) => (
                <TableRow key={farm.id}>
                  <TableCell>
                    <Link
                      href={`/farms/${farm.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {farm.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {farm.managerName ?? "Unassigned"}
                  </TableCell>
                  <TableCell>{farm.plotCount}</TableCell>
                  <TableCell>{farm.totalAreaHectares} ha</TableCell>
                  <TableCell>{farm.allocatedPlotHectares} ha</TableCell>
                  <TableCell>{farm.remainingHectares} ha</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {farm.ownership.type}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
