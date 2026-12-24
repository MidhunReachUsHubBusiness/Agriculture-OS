"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Box, CheckCircle2, Truck, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/utils/api-client";
import type { StorageLocationDTO } from "@/modules/warehouses/services/storage-location.service";
import { formatHarvestLabel } from "../constants/harvest.constants";
import type { HarvestBatchDTO } from "../services/harvest.service";

export function HarvestBatchesView({
  initialBatches,
  warehouses,
  storageLocations,
  inventoryItems,
  canManage,
}: {
  initialBatches: HarvestBatchDTO[];
  warehouses: { id: string; name: string }[];
  storageLocations: StorageLocationDTO[];
  inventoryItems: { id: string; name: string; sku: string }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [batches, setBatches] = useState(initialBatches);
  const [receiveTarget, setReceiveTarget] = useState<HarvestBatchDTO | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const [recvForm, setRecvForm] = useState({
    warehouseId: warehouses[0]?.id ?? "",
    storageLocationId: "",
    inventoryItemId: inventoryItems[0]?.id ?? "",
    unitCostEstimate: "1.2",
  });

  const filteredLocations = storageLocations.filter(
    (l) => l.warehouseId === recvForm.warehouseId
  );

  async function handleReceive(e: React.FormEvent) {
    e.preventDefault();
    if (!receiveTarget) return;
    setSubmitting(true);
    try {
      const { data: updated } = await apiFetch<HarvestBatchDTO>(
        `/api/harvest/batches/${receiveTarget.id}/receive`,
        {
          method: "POST",
          body: JSON.stringify({
            warehouseId: recvForm.warehouseId,
            storageLocationId: recvForm.storageLocationId || null,
            inventoryItemId: recvForm.inventoryItemId,
            unitCostEstimate: Number(recvForm.unitCostEstimate),
          }),
        }
      );
      setBatches((prev) =>
        prev.map((b) => (b.id === receiveTarget.id ? updated : b))
      );
      setReceiveTarget(null);
      toast.success(
        `Received ${updated.batchCode} into ${updated.warehouseName ?? "warehouse"} & created inventory transaction`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Receiving failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDispatchAction(
    batch: HarvestBatchDTO,
    action: "ready_for_dispatch" | "dispatch"
  ) {
    try {
      const { data: updated } = await apiFetch<HarvestBatchDTO>(
        `/api/harvest/batches/${batch.id}/dispatch`,
        {
          method: "POST",
          body: JSON.stringify({ action }),
        }
      );
      setBatches((prev) =>
        prev.map((b) => (b.id === batch.id ? updated : b))
      );
      toast.success(
        action === "dispatch"
          ? `Batch ${batch.batchCode} marked dispatched`
          : `Batch ${batch.batchCode} prepared for dispatch`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Batch & Harvest Date</th>
                  <th className="px-4 py-3">Full Traceability Chain</th>
                  <th className="px-4 py-3">Balance / Packaging</th>
                  <th className="px-4 py-3">Warehouse & Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {batches.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      <Box className="mx-auto mb-2 size-6 opacity-40" />
                      No harvest batches generated yet.
                    </td>
                  </tr>
                ) : (
                  batches.map((b) => (
                    <tr key={b.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-primary">
                          {b.batchCode}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(b.harvestDate).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium">
                          {b.cropName} · {b.farmName}
                        </div>
                        <div className="text-muted-foreground">
                          Plot: {b.plotName} → Cycle: {b.cycleName}
                        </div>
                        {b.gradeName && (
                          <div className="text-muted-foreground">
                            Grade: {b.gradeName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">
                          {b.currentQuantityKg.toLocaleString()} kg
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatHarvestLabel(b.packagingType)} (
                          {b.packagedUnits} units)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>{b.warehouseName ?? "Pending Intake"}</div>
                        {b.storageLocationName && (
                          <div className="text-muted-foreground">
                            {b.storageLocationName}
                          </div>
                        )}
                        {b.inventoryTransactionId && (
                          <div className="font-mono text-[11px] text-emerald-700">
                            Ledger Synced
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            b.status === "in_storage" ||
                            b.status === "ready_for_dispatch"
                              ? "default"
                              : b.status === "quarantined"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {formatHarvestLabel(b.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <div className="flex justify-end gap-1.5">
                            {b.status === "pending_intake" && (
                              <Button
                                size="sm"
                                disabled={
                                  warehouses.length === 0 ||
                                  inventoryItems.length === 0
                                }
                                onClick={() => setReceiveTarget(b)}
                              >
                                <Warehouse className="size-3.5" />
                                Receive to Storage
                              </Button>
                            )}
                            {b.status === "in_storage" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleDispatchAction(b, "ready_for_dispatch")
                                }
                              >
                                <CheckCircle2 className="size-3.5" />
                                Prep Dispatch
                              </Button>
                            )}
                            {b.status === "ready_for_dispatch" && (
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleDispatchAction(b, "dispatch")
                                }
                              >
                                <Truck className="size-3.5" />
                                Dispatch
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(receiveTarget)}
        onOpenChange={(open) => {
          if (!open) setReceiveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Receive {receiveTarget?.batchCode} into Warehouse Storage
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReceive} className="space-y-3">
            <div className="space-y-1">
              <Label>Target Inventory Product (SKU) *</Label>
              <select
                value={recvForm.inventoryItemId}
                onChange={(e) =>
                  setRecvForm({ ...recvForm, inventoryItemId: e.target.value })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {inventoryItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Warehouse *</Label>
              <select
                value={recvForm.warehouseId}
                onChange={(e) =>
                  setRecvForm({
                    ...recvForm,
                    warehouseId: e.target.value,
                    storageLocationId: "",
                  })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Storage Zone / Bin (Optional)</Label>
              <select
                value={recvForm.storageLocationId}
                onChange={(e) =>
                  setRecvForm({
                    ...recvForm,
                    storageLocationId: e.target.value,
                  })
                }
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">General Warehouse Area</option>
                {filteredLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.name} ({l.availableKg} kg free)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Unit Cost Estimate ($/kg)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={recvForm.unitCostEstimate}
                onChange={(e) =>
                  setRecvForm({ ...recvForm, unitCostEstimate: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReceiveTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Receiving..."
                  : "Receive & Create Inventory Txn"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
