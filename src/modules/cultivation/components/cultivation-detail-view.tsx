"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import {
  Activity,
  Calendar,
  Edit2,
  GitBranch,
  Layers,
  Scale,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormFieldWrapper } from "@/components/shared/form-field";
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
import { YIELD_UNITS } from "@/modules/crops/constants/crop.constants";
import type { InventoryItemDTO } from "@/modules/inventory/services/inventory.service";
import type { OrganizationMemberDTO } from "@/modules/organizations/services/membership.service";
import type { WarehouseDTO } from "@/modules/warehouses/services/warehouse.service";
import type { PaginatedResult } from "@/types";
import { CULTIVATION_STATUSES } from "../constants/cultivation.constants";
import {
  cultivationCyclePayloadSchema,
  type CultivationCyclePayloadInput,
} from "../schemas/cultivation.schema";
import type {
  CultivationActivityDTO,
  CultivationCycleDTO,
  CultivationStageDTO,
} from "../services/cultivation.service";
import { CultivationActivitiesView } from "./cultivation-activities-view";

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function CultivationDetailView({
  cycle,
  stages,
  initialActivities,
  managers,
  inventoryItems = [],
  warehouses = [],
  canManage,
}: {
  cycle: CultivationCycleDTO;
  stages: CultivationStageDTO[];
  initialActivities: PaginatedResult<CultivationActivityDTO>;
  managers: OrganizationMemberDTO[];
  inventoryItems?: Pick<
    InventoryItemDTO,
    "id" | "name" | "sku" | "unit" | "totalQuantityOnHand"
  >[];
  warehouses?: Pick<WarehouseDTO, "id" | "name" | "code">[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CultivationCyclePayloadInput>({
    resolver: zodResolver(
      cultivationCyclePayloadSchema
    ) as unknown as Resolver<CultivationCyclePayloadInput>,
    defaultValues: {
      farmId: cycle.farmId,
      plotId: cycle.plotId,
      cropId: cycle.cropId,
      varietyId: cycle.varietyId,
      lifecycleTemplateId: cycle.lifecycleTemplateId,
      name: cycle.name,
      code: cycle.code,
      seasonLabel: cycle.seasonLabel ?? "",
      startDate: cycle.startDate.slice(0, 10) as unknown as Date,
      expectedHarvestDate: cycle.expectedHarvestDate.slice(0, 10) as unknown as Date,
      cultivatedArea: cycle.cultivatedArea,
      expectedYield: cycle.expectedYield,
      actualYield: {
        quantity: cycle.actualYield.quantity,
        unit: cycle.actualYield.unit as CultivationCyclePayloadInput["expectedYield"]["unit"],
      },
      managerMembershipId: cycle.managerMembershipId,
      status: cycle.status,
      notes: cycle.notes ?? "",
    },
  });

  const editStatus = useWatch({ control, name: "status" });
  const editAreaUnit = useWatch({ control, name: "cultivatedArea.unit" });
  const editExpectedUnit = useWatch({ control, name: "expectedYield.unit" });
  const editActualUnit = useWatch({ control, name: "actualYield.unit" });
  const editManagerId = useWatch({ control, name: "managerMembershipId" });

  async function onSaveEdit(values: CultivationCyclePayloadInput) {
    try {
      await apiFetch(`/api/cultivation/${cycle.id}`, {
        method: "PATCH",
        body: JSON.stringify(values),
      });
      toast.success("Cultivation cycle updated");
      setEditOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update cycle"
      );
    }
  }

  async function handleDeleteCycle() {
    setDeleting(true);
    try {
      await apiFetch(`/api/cultivation/${cycle.id}`, { method: "DELETE" });
      toast.success("Cultivation cycle deleted");
      router.push("/cultivation");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Cannot delete cultivation cycle"
      );
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  const pct =
    cycle.stageProgress.total > 0
      ? Math.round(
          (cycle.stageProgress.completed / cycle.stageProgress.total) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          href={`/cultivation/${cycle.id}/timeline`}
          className={buttonVariants({ size: "sm" })}
        >
          <GitBranch className="size-4" />
          Manage Lifecycle Timeline
        </Link>
        {canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Edit2 className="size-4" />
              Edit Cycle
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              Delete Cycle
            </Button>
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Cultivated Footprint"
          value={`${cycle.cultivatedAreaHectares} ha`}
          subtitle={`${cycle.farmName} · ${cycle.plotName}`}
          badge={formatLabel(cycle.status)}
          icon={Layers}
        />
        <StatCard
          title="Lifecycle Progress"
          value={`${pct}%`}
          subtitle={
            cycle.stageProgress.activeStageName
              ? `Current: ${cycle.stageProgress.activeStageName}`
              : `${cycle.stageProgress.completed}/${cycle.stageProgress.total} stages done`
          }
          icon={GitBranch}
        />
        <StatCard
          title="Yield Target vs. Actual"
          value={`${cycle.expectedYield.quantity} ${cycle.expectedYield.unit}`}
          subtitle={
            cycle.actualYield.quantity != null
              ? `Recorded actual: ${cycle.actualYield.quantity} ${cycle.actualYield.unit}`
              : "Actual yield pending harvest"
          }
          icon={Scale}
        />
        <StatCard
          title="Harvest Schedule"
          value={cycle.expectedHarvestDate.slice(0, 10)}
          subtitle={`Started ${cycle.startDate.slice(0, 10)} · ${initialActivities.meta.totalItems} activities`}
          icon={Calendar}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">
                Lifecycle Stages Snapshot
              </CardTitle>
              <CardDescription>
                Active agronomic progression for {cycle.cropName}
                {cycle.varietyName ? ` — ${cycle.varietyName}` : ""}.
              </CardDescription>
            </div>
            <Link
              href={`/cultivation/${cycle.id}/timeline`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Open Full Timeline
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {stages.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded-md border p-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {st.order}. {st.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {st.plannedStartDate?.slice(0, 10) ?? "Unscheduled"}
                      {st.plannedEndDate
                        ? ` → ${st.plannedEndDate.slice(0, 10)}`
                        : ""}
                    </p>
                  </div>
                  <Badge
                    variant={
                      st.status === "completed"
                        ? "default"
                        : st.status === "in_progress"
                          ? "secondary"
                          : "outline"
                    }
                    className="capitalize"
                  >
                    {st.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cycle Profile</CardTitle>
            <CardDescription>Ownership & assignment details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Crop & Variety</p>
              <Link
                href={`/crops/${cycle.cropId}`}
                className="font-medium text-primary hover:underline"
              >
                {cycle.cropName}
              </Link>
              <p className="text-xs text-muted-foreground">
                {cycle.varietyName ?? "Standard cultivar"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Field Location</p>
              <Link
                href={`/farms/${cycle.farmId}`}
                className="font-medium text-primary hover:underline"
              >
                {cycle.farmName}
              </Link>
              <p className="text-xs text-muted-foreground">
                Plot:{" "}
                <Link
                  href={`/farms/plots/${cycle.plotId}`}
                  className="hover:underline"
                >
                  {cycle.plotName}
                </Link>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Assigned Manager</p>
              <p className="font-medium">
                {cycle.managerName ?? "Not assigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Season</p>
              <p className="font-medium">{cycle.seasonLabel ?? "—"}</p>
            </div>
            {cycle.notes && (
              <div>
                <p className="text-xs text-muted-foreground">Notes</p>
                <p className="text-xs text-foreground">{cycle.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-primary" />
            <CardTitle className="text-base">
              Cultivation Activity History
            </CardTitle>
          </div>
          <CardDescription>
            All planting, fertilization, irrigation, pest, disease, and crop
            inspection records logged against {cycle.name}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CultivationActivitiesView
            initialItems={initialActivities.items}
            initialMeta={initialActivities.meta}
            scopedCycleId={cycle.id}
            stages={stages}
            inventoryItems={inventoryItems}
            warehouses={warehouses}
            canManage={canManage}
          />
        </CardContent>
      </Card>

      <FormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        title={`Edit Cultivation Cycle — ${cycle.name}`}
        description="Update schedule, cultivated footprint, yield results, manager, or cycle status."
        size="lg"
      >
        <form onSubmit={handleSubmit(onSaveEdit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormFieldWrapper
              id="edit-cyc-name"
              label="Cycle Name"
              required
              error={errors.name?.message}
            >
              <Input id="edit-cyc-name" {...register("name")} />
            </FormFieldWrapper>
            <FormFieldWrapper
              id="edit-cyc-code"
              label="Cycle Code"
              required
              error={errors.code?.message}
            >
              <Input id="edit-cyc-code" {...register("code")} />
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-season" label="Season Label">
              <Input id="edit-cyc-season" {...register("seasonLabel")} />
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-status" label="Status">
              <Select
                value={editStatus}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "status",
                      val as CultivationCyclePayloadInput["status"],
                      { shouldValidate: true }
                    );
                  }
                }}
              >
                <SelectTrigger id="edit-cyc-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CULTIVATION_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {formatLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper
              id="edit-cyc-start"
              label="Start Date"
              required
              error={errors.startDate?.message}
            >
              <Input id="edit-cyc-start" type="date" {...register("startDate")} />
            </FormFieldWrapper>
            <FormFieldWrapper
              id="edit-cyc-harvest"
              label="Expected Harvest Date"
              required
              error={errors.expectedHarvestDate?.message}
            >
              <Input id="edit-cyc-harvest" type="date" {...register("expectedHarvestDate")} />
            </FormFieldWrapper>
            <FormFieldWrapper
              id="edit-cyc-area"
              label="Cultivated Area"
              error={errors.cultivatedArea?.value?.message}
            >
              <Input
                id="edit-cyc-area"
                type="number"
                step="0.01"
                {...register("cultivatedArea.value", { valueAsNumber: true })}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-area-unit" label="Area Unit">
              <Select
                value={editAreaUnit}
                onValueChange={(val) => {
                  if (val === "hectares" || val === "acres") {
                    setValue("cultivatedArea.unit", val, {
                      shouldValidate: true,
                    });
                  }
                }}
              >
                <SelectTrigger id="edit-cyc-area-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hectares">Hectares</SelectItem>
                  <SelectItem value="acres">Acres</SelectItem>
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-exp-yield" label="Expected Yield">
              <Input
                id="edit-cyc-exp-yield"
                type="number"
                step="0.01"
                {...register("expectedYield.quantity", { valueAsNumber: true })}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-exp-unit" label="Expected Yield Unit">
              <Select
                value={editExpectedUnit}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "expectedYield.unit",
                      val as CultivationCyclePayloadInput["expectedYield"]["unit"],
                      { shouldValidate: true }
                    );
                  }
                }}
              >
                <SelectTrigger id="edit-cyc-exp-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YIELD_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-act-yield" label="Actual Yield (optional)">
              <Input
                id="edit-cyc-act-yield"
                type="number"
                step="0.01"
                {...register("actualYield.quantity")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="edit-cyc-act-unit" label="Actual Yield Unit">
              <Select
                value={editActualUnit ?? "tonnes"}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "actualYield.unit",
                      val as CultivationCyclePayloadInput["expectedYield"]["unit"],
                      { shouldValidate: true }
                    );
                  }
                }}
              >
                <SelectTrigger id="edit-cyc-act-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YIELD_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          </div>

          <FormFieldWrapper id="edit-cyc-manager" label="Assigned Manager">
            <Select
              value={editManagerId ?? "none"}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "managerMembershipId",
                    val === "none" ? null : val,
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="edit-cyc-manager">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {managers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} ({m.roleName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="edit-cyc-notes" label="Notes">
            <Textarea id="edit-cyc-notes" rows={2} {...register("notes")} />
          </FormFieldWrapper>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Cycle"}
            </Button>
          </div>
        </form>
      </FormModal>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Cultivation Cycle"
        description={`Delete "${cycle.name}"? Deletion is blocked if field activities are already logged under this cycle.`}
        confirmLabel="Delete Cycle"
        variant="destructive"
        isLoading={deleting}
        onConfirm={handleDeleteCycle}
      />
    </div>
  );
}
