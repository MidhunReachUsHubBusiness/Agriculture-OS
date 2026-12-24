"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/utils/api-client";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import type {
  InventoryBatchDTO,
  InventoryItemDTO,
} from "../services/inventory.service";

export function StockMovementModal({
  open,
  onOpenChange,
  items,
  warehouses,
  batches = [],
  fixedItemId,
  defaultKind = "stock_in",
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: Pick<InventoryItemDTO, "id" | "name" | "sku" | "unit" | "standardUnitCost">[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  batches?: InventoryBatchDTO[];
  fixedItemId?: string;
  defaultKind?: "stock_in" | "stock_out" | "adjustment_in" | "adjustment_out";
  onSuccess: () => void;
}) {
  const [movementKind, setMovementKind] = useState(defaultKind);
  const [itemId, setItemId] = useState(fixedItemId ?? items[0]?.id ?? "");
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [batchId, setBatchId] = useState("auto");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const isPositive =
    movementKind === "stock_in" || movementKind === "adjustment_in";

  const filteredBatches = batches.filter(
    (b) => b.itemId === itemId && b.warehouseId === warehouseId
  );

  async function handleSave() {
    if (!itemId || !warehouseId) {
      toast.error("Select both an inventory item and a warehouse");
      return;
    }
    const numQty = Number(quantity);
    if (!numQty || numQty <= 0) {
      toast.error("Enter a valid positive quantity");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/inventory/movements", {
        method: "POST",
        body: JSON.stringify({
          movementKind,
          itemId,
          warehouseId,
          batchId: !isPositive && batchId !== "auto" ? batchId : null,
          batchNumber: isPositive && batchNumber.trim() ? batchNumber.trim() : null,
          expiryDate: isPositive && expiryDate ? expiryDate : null,
          quantity: numQty,
          unitCost:
            isPositive && unitCost !== "" ? Number(unitCost) : null,
          reason: reason.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      toast.success("Inventory transaction recorded cleanly");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to post stock movement"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Record Inventory Stock Movement"
      description="Every stock balance change atomically records a ledger transaction inside a MongoDB transaction."
      size="lg"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormFieldWrapper id="mov-kind" label="Movement Type" required>
            <Select
              value={movementKind}
              onValueChange={(v) => {
                if (
                  v === "stock_in" ||
                  v === "stock_out" ||
                  v === "adjustment_in" ||
                  v === "adjustment_out"
                ) {
                  setMovementKind(v);
                }
              }}
            >
              <SelectTrigger id="mov-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="stock_in">Stock-In (Receipt / Opening)</SelectItem>
                <SelectItem value="stock_out">Stock-Out (Issue / Usage)</SelectItem>
                <SelectItem value="adjustment_in">Adjustment (+) Count Surplus</SelectItem>
                <SelectItem value="adjustment_out">Adjustment (-) Shrinkage / Damage</SelectItem>
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          {!fixedItemId && (
            <FormFieldWrapper id="mov-item" label="Inventory Item" required>
              <Select
                value={itemId}
                onValueChange={(v) => {
                  if (v) setItemId(v);
                }}
              >
                <SelectTrigger id="mov-item">
                  <SelectValue placeholder="Choose item" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((it) => (
                    <SelectItem key={it.id} value={it.id}>
                      {it.name} ({it.sku} · {it.unit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}

          <FormFieldWrapper id="mov-wh" label="Warehouse" required>
            <Select
              value={warehouseId}
              onValueChange={(v) => {
                if (v) {
                  setWarehouseId(v);
                  setBatchId("auto");
                }
              }}
            >
              <SelectTrigger id="mov-wh">
                <SelectValue placeholder="Choose warehouse" />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="mov-qty" label="Quantity" required>
            <Input
              id="mov-qty"
              type="number"
              step="0.01"
              min="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </FormFieldWrapper>

          {isPositive ? (
            <>
              <FormFieldWrapper
                id="mov-batch-no"
                label="Batch / Lot Number (optional)"
                hint="Auto-generated if left blank"
              >
                <Input
                  id="mov-batch-no"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="e.g., LOT-2026-A1"
                />
              </FormFieldWrapper>
              <FormFieldWrapper id="mov-cost" label="Unit Cost Override (optional)">
                <Input
                  id="mov-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  placeholder="Uses item standard cost if blank"
                />
              </FormFieldWrapper>
              <FormFieldWrapper id="mov-exp" label="Expiry Date (optional)">
                <Input
                  id="mov-exp"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </FormFieldWrapper>
            </>
          ) : (
            <FormFieldWrapper
              id="mov-batch-sel"
              label="Source Batch"
              hint="Auto uses FEFO (earliest expiry first)"
            >
              <Select
                value={batchId}
                onValueChange={(v) => {
                  if (v) setBatchId(v);
                }}
              >
                <SelectTrigger id="mov-batch-sel">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    Auto (FEFO — earliest expiry first)
                  </SelectItem>
                  {filteredBatches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.batchNumber} ({b.quantityOnHand} {b.unit}
                      {b.expiryDate ? ` · exp ${b.expiryDate.slice(0, 10)}` : ""})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}
        </div>

        <FormFieldWrapper id="mov-reason" label="Reason / Reference">
          <Input
            id="mov-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Opening warehouse count, Damaged bag write-off..."
          />
        </FormFieldWrapper>

        <FormFieldWrapper id="mov-notes" label="Notes">
          <Textarea
            id="mov-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormFieldWrapper>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Posting..." : "Post Stock Transaction"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

export function StockTransferModal({
  open,
  onOpenChange,
  items,
  warehouses,
  batches = [],
  fixedItemId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: Pick<InventoryItemDTO, "id" | "name" | "sku" | "unit">[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  batches?: InventoryBatchDTO[];
  fixedItemId?: string;
  onSuccess: () => void;
}) {
  const [itemId, setItemId] = useState(fixedItemId ?? items[0]?.id ?? "");
  const [sourceWarehouseId, setSourceWarehouseId] = useState(
    warehouses[0]?.id ?? ""
  );
  const [targetWarehouseId, setTargetWarehouseId] = useState(
    warehouses[1]?.id ?? ""
  );
  const [batchId, setBatchId] = useState("auto");
  const [quantity, setQuantity] = useState("5");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const filteredBatches = batches.filter(
    (b) => b.itemId === itemId && b.warehouseId === sourceWarehouseId
  );

  async function handleTransfer() {
    if (!itemId || !sourceWarehouseId || !targetWarehouseId) {
      toast.error("Select item, source warehouse, and destination warehouse");
      return;
    }
    if (sourceWarehouseId === targetWarehouseId) {
      toast.error("Source and destination warehouses must be different");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/inventory/transfers", {
        method: "POST",
        body: JSON.stringify({
          itemId,
          sourceWarehouseId,
          targetWarehouseId,
          batchId: batchId === "auto" ? null : batchId,
          quantity: Number(quantity),
          reason: reason.trim() || null,
        }),
      });
      toast.success("Stock transferred cleanly between warehouses");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Transfer failed"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Inter-Warehouse Stock Transfer"
      description="Atomically deduct stock from source warehouse and credit destination warehouse preserving batch traceability."
      size="lg"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {!fixedItemId && (
            <FormFieldWrapper id="trf-item" label="Inventory Item" required>
              <Select
                value={itemId}
                onValueChange={(v) => {
                  if (v) setItemId(v);
                }}
              >
                <SelectTrigger id="trf-item">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {items.map((it) => (
                    <SelectItem key={it.id} value={it.id}>
                      {it.name} ({it.sku})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}

          <FormFieldWrapper id="trf-qty" label="Quantity to Transfer" required>
            <Input
              id="trf-qty"
              type="number"
              step="0.01"
              min="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </FormFieldWrapper>

          <FormFieldWrapper id="trf-src" label="From Warehouse" required>
            <Select
              value={sourceWarehouseId}
              onValueChange={(v) => {
                if (v) {
                  setSourceWarehouseId(v);
                  setBatchId("auto");
                }
              }}
            >
              <SelectTrigger id="trf-src">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="trf-dst" label="To Warehouse" required>
            <Select
              value={targetWarehouseId}
              onValueChange={(v) => {
                if (v) setTargetWarehouseId(v);
              }}
            >
              <SelectTrigger id="trf-dst">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="trf-batch"
            label="Specific Source Batch (optional)"
          >
            <Select
              value={batchId}
              onValueChange={(v) => {
                if (v) setBatchId(v);
              }}
            >
              <SelectTrigger id="trf-batch">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto (FEFO / FIFO)</SelectItem>
                {filteredBatches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.batchNumber} ({b.quantityOnHand} {b.unit})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="trf-reason" label="Transfer Note / Reason">
            <Input
              id="trf-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Field station replenishment"
            />
          </FormFieldWrapper>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleTransfer} disabled={saving}>
            {saving ? "Transferring..." : "Transfer Stock"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}
