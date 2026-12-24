"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Clock, Download, ShoppingCart } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatInventoryLabel } from "../constants/inventory.constants";
import type {
  InventoryBatchDTO,
  InventoryItemDTO,
} from "../services/inventory.service";

function escapeCsv(val: string | number | null | undefined): string {
  const s = val == null ? "" : String(val);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename: string, lines: string[]) {
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function LowStockReportView({
  lowStockItems,
  canPurchase,
}: {
  lowStockItems: InventoryItemDTO[];
  canPurchase: boolean;
}) {
  const totalDeficitValue = useMemo(
    () =>
      lowStockItems.reduce((sum, it) => {
        const deficit = Math.max(
          it.reorderQuantity,
          it.minimumStockLevel - it.totalQuantityOnHand
        );
        return sum + deficit * it.standardUnitCost;
      }, 0),
    [lowStockItems]
  );

  function exportCsv() {
    const header = [
      "SKU",
      "Name",
      "Group",
      "Unit",
      "On Hand",
      "Min Stock",
      "Deficit",
      "Reorder Qty",
      "Preferred Supplier",
    ].join(",");
    const rows = lowStockItems.map((it) =>
      [
        escapeCsv(it.sku),
        escapeCsv(it.name),
        escapeCsv(it.itemGroup),
        escapeCsv(it.unit),
        it.totalQuantityOnHand,
        it.minimumStockLevel,
        Math.max(0, it.minimumStockLevel - it.totalQuantityOnHand),
        it.reorderQuantity,
        escapeCsv(it.preferredSupplierName),
      ].join(",")
    );
    downloadCsv(
      `low-stock-report-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows]
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={lowStockItems.length === 0}
        >
          <Download className="size-4" />
          Export Low-Stock CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="SKUs At / Below Min"
          value={lowStockItems.length}
          subtitle="Active items requiring replenishment"
          icon={AlertTriangle}
        />
        <StatCard
          title="Zero-Stock Critical SKUs"
          value={
            lowStockItems.filter((i) => i.totalQuantityOnHand <= 0).length
          }
          subtitle="Immediate stockout risk"
        />
        <StatCard
          title="Est. Reorder Cost"
          value={`$${totalDeficitValue.toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`}
          subtitle="Based on suggested reorder quantities"
          icon={ShoppingCart}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Replenishment Queue</CardTitle>
          <CardDescription>
            Inventory items whose total stock on hand across warehouses is at or below minimum stock levels.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {lowStockItems.length === 0 ? (
            <EmptyState
              title="All active SKUs are above minimum stock levels"
              description="No low-stock replenishment alerts right now."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                    <th className="py-2 pr-4">Item / SKU</th>
                    <th className="py-2 pr-4">Group</th>
                    <th className="py-2 pr-4">On Hand</th>
                    <th className="py-2 pr-4">Min Level</th>
                    <th className="py-2 pr-4">Suggested Order</th>
                    <th className="py-2 pr-4">Preferred Supplier</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockItems.map((it) => (
                    <tr key={it.id} className="border-b last:border-0">
                      <td className="py-2.5 pr-4">
                        <Link
                          href={`/inventory/items/${it.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {it.name}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {it.sku}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant="outline" className="capitalize">
                          {formatInventoryLabel(it.itemGroup)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-destructive">
                        {it.totalQuantityOnHand} {it.unit}
                      </td>
                      <td className="py-2.5 pr-4">
                        {it.minimumStockLevel} {it.unit}
                      </td>
                      <td className="py-2.5 pr-4 font-medium">
                        {it.reorderQuantity} {it.unit}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                        {it.preferredSupplierName ?? "Unassigned"}
                      </td>
                      <td className="py-2.5 text-right">
                        {canPurchase && (
                          <Link
                            href={`/purchasing/orders?itemId=${it.id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            Reorder
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ExpiryReportView({
  expiringBatches,
}: {
  expiringBatches: InventoryBatchDTO[];
}) {
  const [windowDays, setWindowDays] = useState("90");

  const filtered = useMemo(() => {
    const maxDays = Number(windowDays);
    return expiringBatches.filter(
      (b) => b.daysUntilExpiry != null && b.daysUntilExpiry <= maxDays
    );
  }, [expiringBatches, windowDays]);

  const expiredList = useMemo(
    () => filtered.filter((b) => b.isExpired),
    [filtered]
  );

  const valueAtRisk = useMemo(
    () => filtered.reduce((acc, b) => acc + b.valuation, 0),
    [filtered]
  );

  function exportCsv() {
    const header = [
      "Batch Number",
      "SKU",
      "Item Name",
      "Warehouse",
      "Quantity",
      "Unit",
      "Expiry Date",
      "Days Remaining",
      "Valuation",
    ].join(",");
    const rows = filtered.map((b) =>
      [
        escapeCsv(b.batchNumber),
        escapeCsv(b.itemSku),
        escapeCsv(b.itemName),
        escapeCsv(b.warehouseName),
        b.quantityOnHand,
        escapeCsv(b.unit),
        escapeCsv(b.expiryDate?.slice(0, 10)),
        b.daysUntilExpiry ?? "",
        b.valuation,
      ].join(",")
    );
    downloadCsv(
      `expiry-report-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows]
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select
          value={windowDays}
          onValueChange={(v) => {
            if (v) setWindowDays(v);
          }}
        >
          <SelectTrigger size="sm" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">Already Expired Only</SelectItem>
            <SelectItem value="30">Expired or Expiring ≤ 30 Days</SelectItem>
            <SelectItem value="60">Expired or Expiring ≤ 60 Days</SelectItem>
            <SelectItem value="90">Expired or Expiring ≤ 90 Days</SelectItem>
            <SelectItem value="365">All Expiring Within 1 Year</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={filtered.length === 0}
        >
          <Download className="size-4" />
          Export Expiry CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Expired Batches"
          value={expiredList.length}
          subtitle="Requires quarantine or disposal"
          icon={AlertTriangle}
        />
        <StatCard
          title="Batches In Window"
          value={filtered.length}
          subtitle={`Expiring within ${windowDays} days`}
          icon={Clock}
        />
        <StatCard
          title="Stock Valuation at Risk"
          value={`$${valueAtRisk.toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`}
          subtitle="Current value of listed batches"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Batch Expiry Risk Schedule
          </CardTitle>
          <CardDescription>
            Seed lots, agrochemicals, fertilizers, and perishable inputs ordered by nearest expiration date.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState
              title="No expiring batches in selected horizon"
              description="Adjust the day horizon above or check overall batch inventory."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                    <th className="py-2 pr-4">Batch #</th>
                    <th className="py-2 pr-4">Item</th>
                    <th className="py-2 pr-4">Warehouse</th>
                    <th className="py-2 pr-4">On Hand</th>
                    <th className="py-2 pr-4">Valuation</th>
                    <th className="py-2 pr-4">Expiry Date</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b) => (
                    <tr key={b.id} className="border-b last:border-0">
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold">
                        {b.batchNumber}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Link
                          href={`/inventory/items/${b.itemId}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {b.itemName}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">
                          {b.itemSku}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4">{b.warehouseName}</td>
                      <td className="py-2.5 pr-4">
                        {b.quantityOnHand} {b.unit}
                      </td>
                      <td className="py-2.5 pr-4">
                        ${b.valuation.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs">
                        {b.expiryDate?.slice(0, 10)}
                      </td>
                      <td className="py-2.5">
                        <Badge
                          variant={b.isExpired ? "destructive" : "secondary"}
                        >
                          {b.isExpired
                            ? "Expired"
                            : `${b.daysUntilExpiry} days left`}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
