"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Edit2, Plus, Thermometer, Trash2, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import {
  WAREHOUSE_STATUSES,
  WAREHOUSE_TYPES,
  formatInventoryLabel,
} from "@/modules/inventory/constants/inventory.constants";
import { warehousePayloadSchema } from "@/modules/inventory/schemas/inventory.schema";
import type { WarehouseDTO } from "../services/warehouse.service";

export function WarehousesView({
  warehouses,
  farms,
  canManage,
}: {
  warehouses: WarehouseDTO[];
  farms: Pick<FarmDTO, "id" | "name">[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WarehouseDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WarehouseDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [type, setType] = useState<WarehouseDTO["type"]>("main");
  const [status, setStatus] = useState<WarehouseDTO["status"]>("active");
  const [farmId, setFarmId] = useState("none");
  const [address, setAddress] = useState("");
  const [capacityValue, setCapacityValue] = useState("");
  const [capacityUnit, setCapacityUnit] = useState("tonnes");
  const [temperatureControlled, setTemperatureControlled] = useState(false);
  const [targetTempC, setTargetTempC] = useState("");
  const [managerName, setManagerName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notes, setNotes] = useState("");

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setType("main");
    setStatus("active");
    setFarmId("none");
    setAddress("");
    setCapacityValue("");
    setCapacityUnit("tonnes");
    setTemperatureControlled(false);
    setTargetTempC("");
    setManagerName("");
    setContactPhone("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(w: WarehouseDTO) {
    setEditing(w);
    setName(w.name);
    setCode(w.code);
    setType(w.type);
    setStatus(w.status);
    setFarmId(w.farmId ?? "none");
    setAddress(w.address ?? "");
    setCapacityValue(
      w.capacity.value != null ? String(w.capacity.value) : ""
    );
    setCapacityUnit(w.capacity.unit ?? "tonnes");
    setTemperatureControlled(w.temperatureControlled);
    setTargetTempC(w.targetTempC != null ? String(w.targetTempC) : "");
    setManagerName(w.managerName ?? "");
    setContactPhone(w.contactPhone ?? "");
    setNotes(w.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave() {
    const parsed = warehousePayloadSchema.safeParse({
      name,
      code,
      type,
      status,
      farmId: farmId === "none" ? null : farmId,
      address,
      capacity: {
        value: capacityValue ? Number(capacityValue) : null,
        unit: capacityUnit,
      },
      temperatureControlled,
      targetTempC: temperatureControlled && targetTempC ? Number(targetTempC) : null,
      managerName,
      contactPhone,
      notes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid warehouse fields");
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await apiFetch(`/api/warehouses/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(parsed.data),
        });
        toast.success("Warehouse updated");
      } else {
        await apiFetch("/api/warehouses", {
          method: "POST",
          body: JSON.stringify(parsed.data),
        });
        toast.success("Warehouse registered");
      }
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save warehouse"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/warehouses/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Warehouse deleted");
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete warehouse"
      );
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="flex justify-end">
          <Button size="sm" onClick={openCreate}>
            <Plus className="size-4" />
            Register Warehouse
          </Button>
        </div>
      )}

      {warehouses.length === 0 ? (
        <EmptyState
          title="No storage warehouses configured"
          description="Register storage hubs, chemical bunkers, cold rooms, or farm stores before receiving inventory."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {warehouses.map((w) => (
            <Card key={w.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Warehouse className="size-4 text-primary" />
                    <CardTitle className="text-base">{w.name}</CardTitle>
                  </div>
                  <CardDescription className="font-mono text-xs mt-0.5">
                    {w.code} · {formatInventoryLabel(w.type)}
                  </CardDescription>
                </div>
                <Badge variant={w.status === "active" ? "default" : "secondary"}>
                  {w.status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                <div className="flex justify-between">
                  <span>Stocked Batches</span>
                  <strong className="text-foreground">
                    {w.activeBatchCount} ({w.totalUnitsOnHand} units)
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Stock Valuation</span>
                  <strong className="text-foreground">
                    ${w.totalValuation.toLocaleString()}
                  </strong>
                </div>
                {w.farmName && (
                  <div className="flex justify-between">
                    <span>Linked Farm</span>
                    <strong className="text-foreground">{w.farmName}</strong>
                  </div>
                )}
                {w.temperatureControlled && (
                  <div className="inline-flex items-center gap-1 text-primary font-medium">
                    <Thermometer className="size-3.5" />
                    Climate Controlled
                    {w.targetTempC != null ? ` (${w.targetTempC}°C)` : ""}
                  </div>
                )}

                {canManage && (
                  <div className="flex justify-end gap-1.5 border-t pt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(w)}
                    >
                      <Edit2 className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(w)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <FormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Edit Warehouse — ${editing.code}` : "Register Warehouse"}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="wh-name" label="Warehouse Name" required>
              <Input
                id="wh-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-code" label="Warehouse Code" required>
              <Input
                id="wh-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="WH-MAIN-01"
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-type" label="Facility Type">
              <Select
                value={type}
                onValueChange={(v) => {
                  if (v) setType(v as WarehouseDTO["type"]);
                }}
              >
                <SelectTrigger id="wh-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WAREHOUSE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {formatInventoryLabel(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-status" label="Status">
              <Select
                value={status}
                onValueChange={(v) => {
                  if (v) setStatus(v as WarehouseDTO["status"]);
                }}
              >
                <SelectTrigger id="wh-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WAREHOUSE_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {formatInventoryLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-farm" label="Linked Farm (optional)">
              <Select
                value={farmId}
                onValueChange={(v) => {
                  if (v) setFarmId(v);
                }}
              >
                <SelectTrigger id="wh-farm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Central / Multi-Farm Hub</SelectItem>
                  {farms.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-mgr" label="Storekeeper / Manager">
              <Input
                id="wh-mgr"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-cap-val" label="Storage Capacity">
              <Input
                id="wh-cap-val"
                type="number"
                value={capacityValue}
                onChange={(e) => setCapacityValue(e.target.value)}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="wh-cap-unit" label="Capacity Unit">
              <Input
                id="wh-cap-unit"
                value={capacityUnit}
                onChange={(e) => setCapacityUnit(e.target.value)}
                placeholder="tonnes / pallets / sqm"
              />
            </FormFieldWrapper>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox
                checked={temperatureControlled}
                onCheckedChange={(c) => setTemperatureControlled(Boolean(c))}
              />
              Temperature / Cold-Chain Controlled
            </label>
            {temperatureControlled && (
              <div className="w-40">
                <FormFieldWrapper id="wh-temp" label="Target Temp (°C)">
                  <Input
                    id="wh-temp"
                    type="number"
                    value={targetTempC}
                    onChange={(e) => setTargetTempC(e.target.value)}
                  />
                </FormFieldWrapper>
              </div>
            )}
          </div>

          <FormFieldWrapper id="wh-addr" label="Address / Location Notes">
            <Input
              id="wh-addr"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="wh-notes" label="Notes">
            <Textarea
              id="wh-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormFieldWrapper>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={busy}>
              {busy ? "Saving..." : "Save Warehouse"}
            </Button>
          </div>
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Warehouse"
        description={`Delete "${deleteTarget?.name ?? ""}"? Blocked if active stocked batches or open purchase orders exist.`}
        confirmLabel="Delete Warehouse"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}
