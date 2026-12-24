"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Button } from "@/components/ui/button";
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
import type { SupplierDTO } from "@/modules/purchasing/services/purchasing.service";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import {
  INVENTORY_ITEM_GROUPS,
  INVENTORY_ITEM_STATUSES,
  INVENTORY_UNITS,
  formatInventoryLabel,
} from "../constants/inventory.constants";
import {
  inventoryCategoryPayloadSchema,
  inventoryItemPayloadSchema,
  type InventoryCategoryPayloadInput,
  type InventoryItemPayloadInput,
} from "../schemas/inventory.schema";
import type {
  InventoryCategoryDTO,
  InventoryItemDTO,
} from "../services/inventory.service";

export function InventoryCategoryFormModal({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [itemGroup, setItemGroup] =
    useState<InventoryCategoryPayloadInput["itemGroup"]>("seeds");
  const [defaultUnit, setDefaultUnit] =
    useState<InventoryCategoryPayloadInput["defaultUnit"]>("kg");
  const [trackBatches, setTrackBatches] = useState(true);
  const [trackExpiry, setTrackExpiry] = useState(true);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const parsed = inventoryCategoryPayloadSchema.safeParse({
      name,
      code,
      itemGroup,
      defaultUnit,
      trackBatches,
      trackExpiry,
      description,
      isActive: true,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid category data");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/inventory/categories", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      toast.success("Inventory category created");
      setName("");
      setCode("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save category"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Create Inventory Category"
      description="Organize stock items under agricultural groups (seeds, fertilizers, pesticides, chemicals, tools, parts, packaging, harvested produce)."
      size="md"
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormFieldWrapper id="cat-name" label="Category Name" required>
            <Input
              id="cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Hybrid Vegetable Seeds"
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="cat-code" label="Category Code" required>
            <Input
              id="cat-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CAT-SEED"
            />
          </FormFieldWrapper>
          <FormFieldWrapper id="cat-group" label="Product Group" required>
            <Select
              value={itemGroup}
              onValueChange={(v) => {
                if (v) {
                  setItemGroup(
                    v as InventoryCategoryPayloadInput["itemGroup"]
                  );
                }
              }}
            >
              <SelectTrigger id="cat-group">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INVENTORY_ITEM_GROUPS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {formatInventoryLabel(g)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
          <FormFieldWrapper id="cat-unit" label="Default Unit">
            <Select
              value={defaultUnit}
              onValueChange={(v) => {
                if (v) {
                  setDefaultUnit(
                    v as InventoryCategoryPayloadInput["defaultUnit"]
                  );
                }
              }}
            >
              <SelectTrigger id="cat-unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INVENTORY_UNITS.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox
              checked={trackBatches}
              onCheckedChange={(c) => setTrackBatches(Boolean(c))}
            />
            Track Batch Numbers
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox
              checked={trackExpiry}
              onCheckedChange={(c) => setTrackExpiry(Boolean(c))}
            />
            Track Expiry Dates
          </label>
        </div>

        <FormFieldWrapper id="cat-desc" label="Description">
          <Textarea
            id="cat-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormFieldWrapper>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Create Category"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

export function InventoryItemForm({
  mode,
  initialItem,
  categories,
  warehouses,
  suppliers,
  onSuccess,
  onCancel,
}: {
  mode: "create" | "edit";
  initialItem?: InventoryItemDTO;
  categories: InventoryCategoryDTO[];
  warehouses: Pick<WarehouseDTO, "id" | "name" | "code">[];
  suppliers: Pick<SupplierDTO, "id" | "name" | "code">[];
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InventoryItemPayloadInput>({
    resolver: zodResolver(
      inventoryItemPayloadSchema
    ) as unknown as Resolver<InventoryItemPayloadInput>,
    defaultValues: initialItem
      ? {
          name: initialItem.name,
          sku: initialItem.sku,
          categoryId: initialItem.categoryId,
          unit: initialItem.unit,
          description: initialItem.description ?? "",
          minimumStockLevel: initialItem.minimumStockLevel,
          reorderQuantity: initialItem.reorderQuantity,
          defaultWarehouseId: initialItem.defaultWarehouseId,
          preferredSupplierId: initialItem.preferredSupplierId,
          standardUnitCost: initialItem.standardUnitCost,
          currency: initialItem.currency,
          trackBatches: initialItem.trackBatches,
          trackExpiry: initialItem.trackExpiry,
          manufacturer: initialItem.manufacturer ?? "",
          activeIngredient: initialItem.activeIngredient ?? "",
          status: initialItem.status,
          notes: initialItem.notes ?? "",
        }
      : {
          name: "",
          sku: "",
          categoryId: categories[0]?.id ?? "",
          unit: categories[0]?.defaultUnit ?? "kg",
          description: "",
          minimumStockLevel: 10,
          reorderQuantity: 50,
          defaultWarehouseId: warehouses[0]?.id ?? null,
          preferredSupplierId: null,
          standardUnitCost: 0,
          currency: "USD",
          trackBatches: categories[0]?.trackBatches ?? true,
          trackExpiry: categories[0]?.trackExpiry ?? false,
          manufacturer: "",
          activeIngredient: "",
          status: "active",
          notes: "",
        },
  });

  const categoryId = useWatch({ control, name: "categoryId" });
  const unit = useWatch({ control, name: "unit" });
  const status = useWatch({ control, name: "status" });
  const defaultWarehouseId = useWatch({ control, name: "defaultWarehouseId" });
  const preferredSupplierId = useWatch({ control, name: "preferredSupplierId" });
  const trackBatches = useWatch({ control, name: "trackBatches" });
  const trackExpiry = useWatch({ control, name: "trackExpiry" });

  async function onSubmit(values: InventoryItemPayloadInput) {
    try {
      const endpoint =
        mode === "create"
          ? "/api/inventory/items"
          : `/api/inventory/items/${initialItem?.id ?? ""}`;
      const method = mode === "create" ? "POST" : "PATCH";
      await apiFetch(endpoint, {
        method,
        body: JSON.stringify(values),
      });
      toast.success(
        mode === "create" ? "Inventory item registered" : "Inventory item updated"
      );
      onSuccess();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save inventory item"
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormFieldWrapper
          id="item-name"
          label="Product Name"
          required
          error={errors.name?.message}
        >
          <Input
            id="item-name"
            placeholder="e.g., Urea 46-0-0 Prilled Fertilizer"
            {...register("name")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-sku"
          label="SKU"
          required
          error={errors.sku?.message}
        >
          <Input
            id="item-sku"
            placeholder="FERT-UREA-46"
            {...register("sku")}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-cat"
          label="Category"
          required
          error={errors.categoryId?.message}
        >
          <Select
            value={categoryId}
            onValueChange={(v) => {
              if (v) {
                setValue("categoryId", v, { shouldValidate: true });
                const cat = categories.find((c) => c.id === v);
                if (cat && mode === "create") {
                  setValue("unit", cat.defaultUnit);
                  setValue("trackBatches", cat.trackBatches);
                  setValue("trackExpiry", cat.trackExpiry);
                }
              }
            }}
          >
            <SelectTrigger id="item-cat">
              <SelectValue placeholder="Choose category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} ({formatInventoryLabel(c.itemGroup)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-unit"
          label="Unit of Measure"
          required
          error={errors.unit?.message}
        >
          <Select
            value={unit}
            onValueChange={(v) => {
              if (v) {
                setValue("unit", v as InventoryItemPayloadInput["unit"], {
                  shouldValidate: true,
                });
              }
            }}
          >
            <SelectTrigger id="item-unit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INVENTORY_UNITS.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper
          id="item-min"
          label="Minimum Stock Level"
          error={errors.minimumStockLevel?.message}
        >
          <Input
            id="item-min"
            type="number"
            step="0.01"
            min="0"
            {...register("minimumStockLevel", { valueAsNumber: true })}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-reorder"
          label="Suggested Reorder Qty"
          error={errors.reorderQuantity?.message}
        >
          <Input
            id="item-reorder"
            type="number"
            step="0.01"
            min="0"
            {...register("reorderQuantity", { valueAsNumber: true })}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-cost"
          label="Standard Unit Cost"
          error={errors.standardUnitCost?.message}
        >
          <Input
            id="item-cost"
            type="number"
            step="0.01"
            min="0"
            {...register("standardUnitCost", { valueAsNumber: true })}
          />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-status"
          label="Status"
          error={errors.status?.message}
        >
          <Select
            value={status}
            onValueChange={(v) => {
              if (v) {
                setValue("status", v as InventoryItemPayloadInput["status"], {
                  shouldValidate: true,
                });
              }
            }}
          >
            <SelectTrigger id="item-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INVENTORY_ITEM_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {formatInventoryLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="item-wh" label="Default Warehouse">
          <Select
            value={defaultWarehouseId ?? "none"}
            onValueChange={(v) => {
              if (v) {
                setValue("defaultWarehouseId", v === "none" ? null : v, {
                  shouldValidate: true,
                });
              }
            }}
          >
            <SelectTrigger id="item-wh">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {warehouses.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="item-sup" label="Preferred Supplier">
          <Select
            value={preferredSupplierId ?? "none"}
            onValueChange={(v) => {
              if (v) {
                setValue("preferredSupplierId", v === "none" ? null : v, {
                  shouldValidate: true,
                });
              }
            }}
          >
            <SelectTrigger id="item-sup">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {suppliers.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormFieldWrapper>

        <FormFieldWrapper id="item-mfg" label="Manufacturer / Brand">
          <Input id="item-mfg" {...register("manufacturer")} />
        </FormFieldWrapper>
        <FormFieldWrapper
          id="item-ai"
          label="Active Ingredient / Composition"
        >
          <Input
            id="item-ai"
            placeholder="e.g., Nitrogen 46% / Azoxystrobin"
            {...register("activeIngredient")}
          />
        </FormFieldWrapper>
      </div>

      <div className="flex flex-wrap gap-6 pt-1">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <Checkbox
            checked={Boolean(trackBatches)}
            onCheckedChange={(c) => setValue("trackBatches", Boolean(c))}
          />
          Batch Tracking Enabled
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <Checkbox
            checked={Boolean(trackExpiry)}
            onCheckedChange={(c) => setValue("trackExpiry", Boolean(c))}
          />
          Track Expiry Dates
        </label>
      </div>

      <FormFieldWrapper id="item-desc" label="Description / Storage Notes">
        <Textarea id="item-desc" rows={2} {...register("description")} />
      </FormFieldWrapper>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : mode === "create"
              ? "Register SKU"
              : "Update SKU"}
        </Button>
      </div>
    </form>
  );
}
