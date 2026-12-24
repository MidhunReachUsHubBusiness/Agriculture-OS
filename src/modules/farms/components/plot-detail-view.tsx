"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import {
  Droplets,
  Edit3,
  FileText,
  FlaskConical,
  History,
  Layers,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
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
import { formatDate } from "@/lib/utils/format";
import {
  plotUtilizationEntrySchema,
  type PlotUtilizationEntryInput,
} from "../schemas/farm.schema";
import type { FarmDTO } from "../services/farm.service";
import type { LandDocumentDTO } from "../services/land-document.service";
import type { PlotDTO } from "../services/plot.service";
import type { SoilRecordDTO } from "../services/soil-record.service";
import { PlotForm } from "./plot-form";

export function PlotDetailView({
  plot,
  farms,
  soilRecords,
  documents,
  canUpdate,
  canDelete,
}: {
  plot: PlotDTO;
  farms: FarmDTO[];
  soilRecords: SoilRecordDTO[];
  documents: LandDocumentDTO[];
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const historyForm = useForm<PlotUtilizationEntryInput>({
    resolver: zodResolver(
      plotUtilizationEntrySchema
    ) as unknown as Resolver<PlotUtilizationEntryInput>,
    defaultValues: {
      periodLabel: "",
      usageType: "cultivation",
      cropOrActivity: "",
      startedAt: new Date().toISOString().slice(0, 10) as unknown as Date,
      endedAt: null,
      yieldSummary: "",
      notes: "",
    },
  });

  const usageType = useWatch({
    control: historyForm.control,
    name: "usageType",
  });

  const handleDeletePlot = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/plots/${plot.id}`, { method: "DELETE" });
      toast.success(`Plot "${plot.name}" deleted`);
      router.push(`/farms/${plot.farmId}`);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete plot"
      );
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const onAddUtilization = async (values: PlotUtilizationEntryInput) => {
    try {
      await apiFetch(`/api/plots/${plot.id}/utilization`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      toast.success("Utilization history entry recorded");
      setHistoryOpen(false);
      historyForm.reset();
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to log utilization"
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/farms/${plot.farmId}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          ← Parent Farm: {plot.farmName} ({plot.farmCode})
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canUpdate && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setHistoryOpen(true)}
            >
              <Plus className="size-4" />
              Log Utilization
            </Button>
          )}
          {canUpdate && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Edit3 className="size-4" />
              Edit Plot
            </Button>
          )}
          {canDelete && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              Delete Plot
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Plot Area"
          value={`${plot.areaHectares} ha`}
          subtitle={`${plot.area.value} ${plot.area.unit} measured`}
          badge={plot.status}
          icon={Layers}
        />
        <StatCard
          title="Soil & Irrigation"
          value={plot.soilType.replace("_", " ")}
          subtitle={`Irrigation: ${plot.irrigationType.replace("_", " ")}`}
          badge="Agronomy"
          icon={Droplets}
        />
        <StatCard
          title="Soil Tests"
          value={plot.soilRecordCount}
          subtitle="Recorded soil fertility samples"
          badge="Lab"
          icon={FlaskConical}
        />
        <StatCard
          title="Utilization Logs"
          value={plot.utilizationHistory.length}
          subtitle={`${plot.waterSourceCount} water sources · ${plot.documentCount} docs`}
          badge="History"
          icon={History}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Boundaries & GPS Geolocation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">GPS Center</span>
              <span className="inline-flex items-center gap-1 font-mono text-xs">
                <MapPin className="size-3.5 text-primary" />
                {plot.gpsCenter.latitude != null &&
                plot.gpsCenter.longitude != null
                  ? `${plot.gpsCenter.latitude}, ${plot.gpsCenter.longitude}`
                  : "Not recorded"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Elevation / Slope</span>
              <span className="text-xs">
                {plot.boundaries.elevationMeters ?? "—"} m ·{" "}
                {plot.boundaries.slopePercent ?? "—"}%
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Boundary Vertices</span>
              <span className="text-xs">
                {plot.boundaries.coordinates?.length ?? 0} coordinate points
              </span>
            </div>
            {plot.boundaries.description && (
              <p className="rounded-md bg-muted/50 p-2.5 text-xs text-muted-foreground">
                {plot.boundaries.description}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tenure & Linked Records</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ownership Type</span>
              <Badge variant="secondary" className="capitalize">
                {plot.ownership.type}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Landlord / Holder</span>
              <span>{plot.ownership.landlordName ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lease Reference</span>
              <span className="font-mono text-xs">
                {plot.ownership.leaseReference ?? "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Recent Soil Tests</span>
              <span>{soilRecords.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Attached Documents</span>
              <span>{documents.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Plot Utilization History</CardTitle>
            <CardDescription>
              Historical land usage, seasonal cycles, fallow periods, and soil restoration logs.
            </CardDescription>
          </div>
          {canUpdate && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setHistoryOpen(true)}
            >
              <Plus className="size-4" />
              Add Entry
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {plot.utilizationHistory.length === 0 ? (
            <EmptyState
              icon={History}
              title="No utilization history recorded"
              description="Track prior crop rotations, soil restoration periods, and land preparation history."
            />
          ) : (
            <div className="space-y-3">
              {plot.utilizationHistory.map((entry, idx) => (
                <div
                  key={`${entry.id}-${idx}`}
                  className="flex flex-col gap-1.5 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        {entry.cropOrActivity}
                      </span>
                      <Badge variant="secondary" className="capitalize">
                        {entry.usageType.replace("_", " ")}
                      </Badge>
                      <Badge variant="outline">{entry.periodLabel}</Badge>
                    </div>
                    {entry.yieldSummary && (
                      <p className="text-xs text-primary">
                        Outcome: {entry.yieldSummary}
                      </p>
                    )}
                    {entry.notes && (
                      <p className="text-xs text-muted-foreground">
                        {entry.notes}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(entry.startedAt)} →{" "}
                    {entry.endedAt ? formatDate(entry.endedAt) : "Ongoing"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {documents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Plot Documents & Photos</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-lg border p-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{doc.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {doc.category}
                  </p>
                </div>
                <a
                  href={doc.file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <FileText className="size-3.5" />
                  View
                </a>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <FormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        size="xl"
        title={`Edit Plot: ${plot.name}`}
      >
        <div className="max-h-[75vh] overflow-y-auto pr-1">
          <PlotForm
            mode="edit"
            farms={farms}
            initialPlot={plot}
            onSuccess={() => {
              setEditOpen(false);
              router.refresh();
            }}
          />
        </div>
      </FormModal>

      <FormModal
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        title="Log Plot Utilization History"
        description={`Record land usage period for ${plot.name}.`}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setHistoryOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="plot-utilization-form"
              disabled={historyForm.formState.isSubmitting}
            >
              {historyForm.formState.isSubmitting ? "Saving..." : "Save Entry"}
            </Button>
          </>
        }
      >
        <form
          id="plot-utilization-form"
          onSubmit={historyForm.handleSubmit(onAddUtilization)}
          className="space-y-4"
          noValidate
        >
          <FormFieldWrapper
            id="periodLabel"
            label="Season / Period Label"
            required
            error={historyForm.formState.errors.periodLabel?.message}
          >
            <Input
              id="periodLabel"
              placeholder="e.g. 2026 Kharif / Spring Cycle"
              {...historyForm.register("periodLabel")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper id="usageType" label="Usage Type" required>
            <Select
              value={usageType}
              onValueChange={(val) => {
                if (val) {
                  historyForm.setValue(
                    "usageType",
                    val as PlotUtilizationEntryInput["usageType"]
                  );
                }
              }}
            >
              <SelectTrigger id="usageType" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cultivation">Cultivation</SelectItem>
                <SelectItem value="fallow">Fallow</SelectItem>
                <SelectItem value="soil_restoration">
                  Soil Restoration
                </SelectItem>
                <SelectItem value="pasture">Pasture</SelectItem>
                <SelectItem value="preparation">Land Preparation</SelectItem>
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="cropOrActivity"
            label="Crop or Activity"
            required
            error={historyForm.formState.errors.cropOrActivity?.message}
          >
            <Input
              id="cropOrActivity"
              placeholder="e.g. Winter Wheat or Crimson Clover Cover"
              {...historyForm.register("cropOrActivity")}
            />
          </FormFieldWrapper>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper id="startedAt" label="Start Date" required>
              <Input
                id="startedAt"
                type="date"
                {...historyForm.register("startedAt")}
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="endedAt" label="End Date">
              <Input
                id="endedAt"
                type="date"
                {...historyForm.register("endedAt")}
              />
            </FormFieldWrapper>
          </div>

          <FormFieldWrapper id="yieldSummary" label="Outcome / Yield Summary">
            <Input
              id="yieldSummary"
              placeholder="Optional summary"
              {...historyForm.register("yieldSummary")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper id="utilNotes" label="Notes">
            <Textarea
              id="utilNotes"
              rows={2}
              {...historyForm.register("notes")}
            />
          </FormFieldWrapper>
        </form>
      </FormModal>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Plot"
        description={`Delete "${plot.name}"? Deletion is blocked if the plot is cultivated or has linked soil tests, water sources, or documents.`}
        confirmLabel="Delete Plot"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDeletePlot}
      />
    </div>
  );
}
