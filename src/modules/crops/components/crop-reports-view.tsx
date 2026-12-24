"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { StatCard } from "@/components/shared/stat-card";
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
  ActivitiesByTypeChart,
  AreaByCategoryChart,
  AreaByCropChart,
  CycleStatusChart,
} from "@/modules/cultivation/components/cultivation-analytics-charts";
import type {
  CultivationCycleDTO,
  CultivationDashboardStats,
} from "@/modules/cultivation/services/cultivation.service";
import type { CropDTO } from "../services/crop.service";

function escapeCsv(val: string | number | null | undefined): string {
  const s = val == null ? "" : String(val);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function CropReportsView({
  stats,
  crops,
  cycles,
}: {
  stats: CultivationDashboardStats;
  crops: CropDTO[];
  cycles: CultivationCycleDTO[];
}) {
  function handleExportCsv() {
    const header = [
      "Cycle Code",
      "Cycle Name",
      "Farm",
      "Plot",
      "Crop",
      "Variety",
      "Status",
      "Area (ha)",
      "Start Date",
      "Expected Harvest",
      "Expected Yield",
      "Actual Yield",
      "Yield Unit",
      "Completed Stages",
      "Total Stages",
    ].join(",");

    const rows = cycles.map((c) =>
      [
        escapeCsv(c.code),
        escapeCsv(c.name),
        escapeCsv(c.farmName),
        escapeCsv(c.plotName),
        escapeCsv(c.cropName),
        escapeCsv(c.varietyName),
        escapeCsv(c.status),
        c.cultivatedAreaHectares,
        escapeCsv(c.startDate.slice(0, 10)),
        escapeCsv(c.expectedHarvestDate.slice(0, 10)),
        c.expectedYield.quantity,
        escapeCsv(c.actualYield.quantity),
        escapeCsv(c.expectedYield.unit),
        c.stageProgress.completed,
        c.stageProgress.total,
      ].join(",")
    );

    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `crop-cultivation-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={handleExportCsv}>
          <Download className="size-4" />
          Export Cycles CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Registered Crops"
          value={stats.totalCrops}
          subtitle={`${stats.activeCrops} active · ${stats.totalVarieties} varieties`}
        />
        <StatCard
          title="Lifecycle Templates"
          value={stats.totalTemplates}
          subtitle="Configurable stage workflows"
        />
        <StatCard
          title="Cultivated Area"
          value={`${stats.totalCultivatedHectares} ha`}
          subtitle={`${stats.totalCycles} total cycles (${stats.activeCycles} active)`}
        />
        <StatCard
          title="Logged Field Activities"
          value={stats.totalActivities}
          subtitle={`${stats.completedCycles} harvested/completed cycles`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AreaByCropChart data={stats.areaByCrop} />
        <AreaByCategoryChart data={stats.areaByCategory} />
        <CycleStatusChart data={stats.cyclesByStatus} />
        <ActivitiesByTypeChart data={stats.activitiesByType} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Crop Master & Yield Summary
          </CardTitle>
          <CardDescription>
            Operational performance across all crops registered in the catalogue.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Crop</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Default Duration</th>
                  <th className="py-2 pr-4">Varieties</th>
                  <th className="py-2 pr-4">Templates</th>
                  <th className="py-2 pr-4">Cycles</th>
                  <th className="py-2">Allocated Area</th>
                </tr>
              </thead>
              <tbody>
                {crops.map((crop) => {
                  const cropCycles = cycles.filter((c) => c.cropId === crop.id);
                  const areaSum = cropCycles.reduce(
                    (acc, c) => acc + c.cultivatedAreaHectares,
                    0
                  );
                  return (
                    <tr key={crop.id} className="border-b last:border-0">
                      <td className="py-2.5 pr-4">
                        <Link
                          href={`/crops/${crop.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {crop.name}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {crop.code}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant="outline" className="capitalize">
                          {crop.category}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">
                        {crop.configuration.defaultDurationDays} days
                      </td>
                      <td className="py-2.5 pr-4">{crop.varietyCount}</td>
                      <td className="py-2.5 pr-4">{crop.templateCount}</td>
                      <td className="py-2.5 pr-4">{cropCycles.length}</td>
                      <td className="py-2.5 font-medium">
                        {areaSum.toFixed(2)} ha
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
