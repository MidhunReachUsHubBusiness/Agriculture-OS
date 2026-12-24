"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils/format";
import type { AuditLogDTO } from "@/modules/auth/services/audit.service";

const columns: ColumnDef<AuditLogDTO>[] = [
  {
    accessorKey: "action",
    header: "Action",
    cell: ({ row }) => (
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
        {row.original.action}
      </code>
    ),
  },
  {
    accessorKey: "resourceType",
    header: "Resource",
    cell: ({ row }) => (
      <Badge variant="outline">{row.original.resourceType}</Badge>
    ),
  },
  {
    accessorKey: "actorEmail",
    header: "Actor",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {row.original.actorEmail ?? row.original.actorUserId ?? "System"}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Timestamp",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {formatDate(row.original.createdAt, {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </span>
    ),
  },
];

export function AuditLogsView({ logs }: { logs: AuditLogDTO[] }) {
  return (
    <DataTable
      columns={columns}
      data={logs}
      searchKey="action"
      searchPlaceholder="Filter audit actions..."
      emptyTitle="No audit events recorded yet"
      emptyDescription="Security, organization, membership, and role actions appear here automatically."
    />
  );
}
