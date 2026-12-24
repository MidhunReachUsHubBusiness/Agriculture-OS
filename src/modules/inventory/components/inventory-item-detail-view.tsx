"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  Edit2,
  Package,
  Scale,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormModal } from "@/components/shared/form-modal";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/utils/api-client";
import type { SupplierDTO } from "@/modules/purchasing/services/purchasing.service";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import { formatInventoryLabel } from "../constants/inventory.constants";
import type {
  InventoryBatchDTO,
  InventoryCategoryDTO,
  InventoryItemDTO,
  InventoryTransactionDTO,
} from "../services/inventory.service";
import { InventoryItemForm } from "./item-form-modal";
import { StockMovementModal, StockTransferModal } from "./stock-action-modals";

export function InventoryItemDetailView({
  item,
  batches,
  movements,
  categories,
  warehouses,
  suppliers,
  canManage,
  canPurchase,
}: {
  item: InventoryItemDTO;
  batches: InventoryBatchDTO[];
  movements: InventoryTransactionDTO[];
  categories: InventoryCategoryDTO[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  suppliers: Pick<SupplierDTO, "id" | "name" | "code">[];
  canManage: boolean;
  canPurchase: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/api/inventory/items/${item.id}`, { method: "DELETE" });
      toast.success("Inventory item removed");
      router.push("/inventory/items");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete inventory item"
      );
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="capitalize">
            {formatInventoryLabel(item.itemGroup)}
          </Badge>
          <Badge variant={item.status === "active" ? "default" : "secondary"}>
            {item.status}
          </Badge>
          {item.isLowStock && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="size-3" />
              Below Min Level ({item.minimumStockLevel} {item.unit})
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && warehouses.length > 0 && (
            <>
              <Button size="sm" onClick={() => setMoveOpen(true)}>
                <ArrowUpDown className="size-4" />
                Stock In / Out / Adjust
              </Button>
              {warehouses.length > 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTransferOpen(true)}
                >
                  <ArrowLeftRight className="size-4" />
                  Transfer
                </Button>
              )}
            </>
          )}
          {canPurchase && (
            <Link
              href={`/purchasing/orders?itemId=${item.id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ShoppingCart className="size-4" />
              Purchase Order
            </Link>
          )}
          {canManage && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditOpen(true)}
              >
                <Edit2 className="size-4" />
                Edit SKU
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="size-4" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Stock On Hand"
          value={`${item.totalQuantityOnHand} ${item.unit}`}
          subtitle={`${batches.length} active batch(es)`}
          icon={Package}
        />
        <StatCard
          title="Inventory Valuation"
          value={`${item.currency} ${item.totalValuation.toLocaleString()}`}
          subtitle={`Weighted Avg: ${item.averageUnitCost.toFixed(2)}/${item.unit}`}
          icon={Scale}
        />
        <StatCard
          title="Reorder Policy"
          value={`Min ${item.minimumStockLevel} ${item.unit}`}
          subtitle={`Suggested Reorder: ${item.reorderQuantity} ${item.unit}`}
          icon={AlertTriangle}
        />
        <StatCard
          title="Supply & Defaults"
          value={item.defaultWarehouseName ?? "Any Warehouse"}
          subtitle={
            item.preferredSupplierName
              ? `Supplier: ${item.preferredSupplierName}`
              : "No preferred supplier"
          }
          icon={ShoppingCart}
        />
      </div>

      <Tabs defaultValue="batches" className="space-y-4">
        <TabsList>
          <TabsTrigger value="batches">
            Warehouse & Batch Stock ({batches.length})
          </TabsTrigger>
          <TabsTrigger value="movements">
            Stock Movements ({movements.length})
          </TabsTrigger>
          <TabsTrigger value="profile">Item Specifications</TabsTrigger>
        </TabsList>

        <TabsContent value="batches">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Warehouse & Batch Breakdown
              </CardTitle>
              <CardDescription>
                Real-time quantities tracked by warehouse and batch/lot.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {batches.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No stock on hand for this item across warehouses.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Batch #</th>
                        <th className="py-2 pr-4">Warehouse</th>
                        <th className="py-2 pr-4">Quantity</th>
                        <th className="py-2 pr-4">Unit Cost</th>
                        <th className="py-2 pr-4">Valuation</th>
                        <th className="py-2 pr-4">Expiry</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batches.map((b) => (
                        <tr key={b.id} className="border-b last:border-0">
                          <td className="py-2.5 pr-4 font-mono text-xs font-semibold">
                            {b.batchNumber}
                          </td>
                          <td className="py-2.5 pr-4">{b.warehouseName}</td>
                          <td className="py-2.5 pr-4 font-medium">
                            {b.quantityOnHand} {b.unit}
                          </td>
                          <td className="py-2.5 pr-4">
                            {b.unitCost.toFixed(2)}
                          </td>
                          <td className="py-2.5 pr-4">
                            {b.valuation.toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-4 text-xs">
                            {b.expiryDate ? (
                              <span
                                className={
                                  b.isExpired
                                    ? "font-semibold text-destructive"
                                    : b.daysUntilExpiry != null &&
                                        b.daysUntilExpiry <= 60
                                      ? "font-semibold text-amber-600"
                                      : "text-muted-foreground"
                                }
                              >
                                {b.expiryDate.slice(0, 10)}
                                {b.isExpired
                                  ? " (Expired)"
                                  : ` (${b.daysUntilExpiry}d)`}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2.5">
                            <Badge variant="outline" className="capitalize">
                              {b.status}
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
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Recent Ledger Transactions
              </CardTitle>
              <CardDescription>
                Every receipt, deduction, transfer, and cultivation consumption affecting this SKU.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {movements.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No stock movements recorded yet.
                </p>
              ) : (
                <div className="divide-y text-sm">
                  {movements.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-medium">
                          {formatInventoryLabel(m.transactionType)} ·{" "}
                          <span className="font-mono text-xs">
                            {m.batchNumber}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {m.warehouseName}
                          {m.targetWarehouseName
                            ? ` → ${m.targetWarehouseName}`
                            : ""}{" "}
                          · {m.reason ?? m.referenceCode ?? "Ledger posting"} · By{" "}
                          {m.performedByName}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p
                          className={`font-semibold ${
                            m.quantityDelta >= 0
                              ? "text-primary"
                              : "text-destructive"
                          }`}
                        >
                          {m.quantityDelta >= 0 ? "+" : ""}
                          {m.quantityDelta} {m.unit}
                        </p>
                        <p className="text-muted-foreground">
                          Bal: {m.balanceAfter} · {m.performedAt.slice(0, 10)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">SKU Specifications</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Category</p>
                <p className="font-medium">{item.categoryName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Manufacturer</p>
                <p className="font-medium">{item.manufacturer ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Active Ingredient
                </p>
                <p className="font-medium">{item.activeIngredient ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Tracking Flags</p>
                <p className="font-medium">
                  {item.trackBatches ? "Batch Tracked" : "Aggregate Stock"} ·{" "}
                  {item.trackExpiry ? "Expiry Monitored" : "Non-Expiring"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Standard Cost</p>
                <p className="font-medium">
                  {item.currency} {item.standardUnitCost.toFixed(2)} /{" "}
                  {item.unit}
                </p>
              </div>
              <div className="sm:col-span-3">
                <p className="text-xs text-muted-foreground">Description</p>
                <p>{item.description ?? "—"}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        title={`Edit Item — ${item.sku}`}
        size="xl"
      >
        <InventoryItemForm
          mode="edit"
          initialItem={item}
          categories={categories}
          warehouses={warehouses}
          suppliers={suppliers}
          onCancel={() => setEditOpen(false)}
          onSuccess={() => {
            setEditOpen(false);
            router.refresh();
          }}
        />
      </FormModal>

      <StockMovementModal
        open={moveOpen}
        onOpenChange={setMoveOpen}
        items={[item]}
        warehouses={warehouses}
        batches={batches}
        fixedItemId={item.id}
        onSuccess={() => router.refresh()}
      />

      <StockTransferModal
        open={transferOpen}
        onOpenChange={setTransferOpen}
        items={[item]}
        warehouses={warehouses}
        batches={batches}
        fixedItemId={item.id}
        onSuccess={() => router.refresh()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Inventory Item"
        description={`Delete "${item.name}" (${item.sku})? Blocked if batches carry non-zero stock or purchase orders reference this SKU.`}
        confirmLabel="Delete Item"
        variant="destructive"
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
