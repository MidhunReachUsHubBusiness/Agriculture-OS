"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/shared/data-table";

export interface PlatformModuleRow {
  moduleName: string;
  folder: string;
  targetPhase: string;
  status: "Foundation Ready" | "Planned";
  responsibility: string;
}

const columns: ColumnDef<PlatformModuleRow>[] = [
  {
    accessorKey: "moduleName",
    header: "Module",
    cell: ({ row }) => (
      <span className="font-medium text-foreground">
        {row.getValue("moduleName")}
      </span>
    ),
  },
  {
    accessorKey: "folder",
    header: "Module Path",
    cell: ({ row }) => (
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
        {row.getValue("folder")}
      </code>
    ),
  },
  {
    accessorKey: "targetPhase",
    header: "Phase",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status") as PlatformModuleRow["status"];
      return (
        <Badge variant={status === "Foundation Ready" ? "default" : "outline"}>
          {status}
        </Badge>
      );
    },
  },
  {
    accessorKey: "responsibility",
    header: "Scope",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {row.getValue("responsibility")}
      </span>
    ),
  },
];

export function ModuleReadinessTable({ data }: { data: PlatformModuleRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      searchKey="moduleName"
      searchPlaceholder="Search modules..."
      defaultPageSize={10}
    />
  );
}
