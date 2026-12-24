"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Droplets,
  Edit3,
  FileText,
  FlaskConical,
  Layers,
  MapPin,
  Plus,
  Trash2,
  Upload,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/utils/api-client";
import { formatDate } from "@/lib/utils/format";
import type { OrganizationMemberDTO } from "@/modules/organizations/services/membership.service";
import { LAND_DOCUMENT_CATEGORIES } from "../constants/farm.constants";
import type { FarmDTO } from "../services/farm.service";
import type { LandDocumentDTO } from "../services/land-document.service";
import type { PlotDTO } from "../services/plot.service";
import type { SoilRecordDTO } from "../services/soil-record.service";
import type { WaterSourceDTO } from "../services/water-source.service";
import { FarmForm } from "./farm-form";

export function FarmDetailView({
  farm,
  plots,
  soilRecords,
  waterSources,
  documents,
  managers,
  canCreate,
  canUpdate,
  canDelete,
}: {
  farm: FarmDTO;
  plots: PlotDTO[];
  soilRecords: SoilRecordDTO[];
  waterSources: WaterSourceDTO[];
  documents: LandDocumentDTO[];
  managers: OrganizationMemberDTO[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [deleteDocTarget, setDeleteDocTarget] =
    useState<LandDocumentDTO | null>(null);
  const [busy, setBusy] = useState(false);

  // Land document form state
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] =
    useState<(typeof LAND_DOCUMENT_CATEGORIES)[number]>("deed");
  const [docPlotId, setDocPlotId] = useState("__farm_level__");
  const [docUrl, setDocUrl] = useState("");
  const [docKey, setDocKey] = useState<string | null>(null);
  const [docProvider, setDocProvider] = useState<
    "s3" | "cloudinary" | "external"
  >("external");
  const [docMime, setDocMime] = useState<string | null>(null);
  const [docSize, setDocSize] = useState<number | null>(null);
  const [docFilename, setDocFilename] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const handleDeleteFarm = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/farms/${farm.id}`, { method: "DELETE" });
      toast.success(`Farm "${farm.name}" deleted`);
      router.push("/farms/list");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete farm"
      );
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAssetFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await apiFetch<{
        url: string;
        key: string;
        provider: "s3" | "cloudinary";
        mimeType: string;
        sizeBytes: number;
        originalFilename?: string;
      }>("/api/uploads/land-asset", {
        method: "POST",
        body: formData,
      });

      setDocUrl(data.url);
      setDocKey(data.key);
      setDocProvider(data.provider);
      setDocMime(data.mimeType);
      setDocSize(data.sizeBytes);
      setDocFilename(data.originalFilename ?? file.name);
      if (!docTitle) setDocTitle(file.name.replace(/\.[^.]+$/, ""));
      toast.success("File uploaded to object storage");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "File upload failed"
      );
    } finally {
      setUploadingDoc(false);
      event.target.value = "";
    }
  };

  const handleCreateDocument = async () => {
    if (!docTitle.trim() || !docUrl.trim()) {
      toast.error("Document title and URL/uploaded file are required");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/land-documents", {
        method: "POST",
        body: JSON.stringify({
          farmId: farm.id,
          plotId: docPlotId === "__farm_level__" ? null : docPlotId,
          title: docTitle.trim(),
          category: docCategory,
          file: {
            url: docUrl.trim(),
            key: docKey,
            provider: docProvider,
            mimeType: docMime,
            sizeBytes: docSize,
            originalFilename: docFilename,
          },
        }),
      });
      toast.success("Land document attached");
      setDocModalOpen(false);
      setDocTitle("");
      setDocUrl("");
      setDocKey(null);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save document"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDocument = async () => {
    if (!deleteDocTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/land-documents/${deleteDocTarget.id}`, {
        method: "DELETE",
      });
      toast.success("Document removed");
      setDeleteDocTarget(null);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to remove document"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canCreate && (
          <Link
            href={`/farms/plots/new?farmId=${farm.id}`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus className="size-4" />
            Add Plot
          </Link>
        )}
        {canUpdate && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditOpen(true)}
          >
            <Edit3 className="size-4" />
            Edit Farm
          </Button>
        )}
        {canDelete && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="size-4" />
            Delete Farm
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Farm Area"
          value={`${farm.totalAreaHectares} ha`}
          subtitle={`${farm.totalArea.value} ${farm.totalArea.unit} registered`}
          badge={farm.farmType}
          icon={MapPin}
        />
        <StatCard
          title="Plots Allocated"
          value={`${farm.plotCount} plots`}
          subtitle={`${farm.allocatedPlotHectares} ha used / ${farm.remainingHectares} ha free`}
          badge="Capacity"
          icon={Layers}
        />
        <StatCard
          title="Soil Tests"
          value={soilRecords.length}
          subtitle="Laboratory & fertility history records"
          badge="Soil"
          icon={FlaskConical}
        />
        <StatCard
          title="Water & Docs"
          value={`${waterSources.length} / ${documents.length}`}
          subtitle="Water sources / attached deeds & maps"
          badge="Infra"
          icon={Droplets}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Location & Management</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Manager</span>
              <span className="font-medium">
                {farm.managerName ?? "Unassigned"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Address</span>
              <span className="text-right">
                {[
                  farm.location.addressLine1,
                  farm.location.city,
                  farm.location.state,
                  farm.location.country,
                ]
                  .filter(Boolean)
                  .join(", ") || "Not specified"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Climate Zone</span>
              <span>{farm.location.climateZone ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">GPS Coordinates</span>
              <span className="font-mono text-xs">
                {farm.location.coordinates?.latitude != null &&
                farm.location.coordinates?.longitude != null
                  ? `${farm.location.coordinates.latitude}, ${farm.location.coordinates.longitude}`
                  : "Not recorded"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ownership & Lease Tenure</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Tenure Type</span>
              <Badge variant="secondary" className="capitalize">
                {farm.ownership.type}
              </Badge>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Owner / Landlord</span>
              <span>
                {farm.ownership.ownerEntityName ??
                  farm.ownership.leaseProvider ??
                  "—"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Reference</span>
              <span className="font-mono text-xs">
                {farm.ownership.leaseReference ?? "—"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Lease Period</span>
              <span className="text-xs">
                {farm.ownership.leaseStartDate
                  ? `${formatDate(farm.ownership.leaseStartDate)} → ${
                      farm.ownership.leaseEndDate
                        ? formatDate(farm.ownership.leaseEndDate)
                        : "Ongoing"
                    }`
                  : "Freehold / N/A"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="plots" className="space-y-4">
        <TabsList>
          <TabsTrigger value="plots">Plots ({plots.length})</TabsTrigger>
          <TabsTrigger value="soil">Soil Tests ({soilRecords.length})</TabsTrigger>
          <TabsTrigger value="water">
            Water Sources ({waterSources.length})
          </TabsTrigger>
          <TabsTrigger value="documents">
            Documents & Media ({documents.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="plots">
          {plots.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No plots registered on this farm"
              description="Subdivide this farm into measurable land plots with soil types, irrigation, and boundaries."
              actionLabel={canCreate ? "Create First Plot" : undefined}
              actionHref={canCreate ? `/farms/plots/new?farmId=${farm.id}` : undefined}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {plots.map((plot) => (
                <Card key={plot.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm">{plot.name}</CardTitle>
                        <CardDescription className="font-mono text-xs">
                          {plot.code}
                        </CardDescription>
                      </div>
                      <Badge variant="outline">{plot.status}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Area</span>
                      <span className="font-medium text-foreground">
                        {plot.area.value} {plot.area.unit} ({plot.areaHectares} ha)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Soil / Irrigation</span>
                      <span className="capitalize">
                        {plot.soilType.replace("_", " ")} · {plot.irrigationType}
                      </span>
                    </div>
                    <Link
                      href={`/farms/plots/${plot.id}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                        className: "mt-2 w-full",
                      })}
                    >
                      View Plot Details
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="soil">
          {soilRecords.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="No soil tests recorded"
              description="Log soil pH, NPK, organic matter, and laboratory recommendations."
              actionLabel="Go to Soil Records"
              actionHref={`/farms/soil-records?farmId=${farm.id}`}
            />
          ) : (
            <div className="space-y-2">
              {soilRecords.map((rec) => (
                <Card key={rec.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">
                        {rec.plotName ? `${rec.plotName} — ` : ""}
                        pH {rec.phLevel} ({rec.soilType.replace("_", " ")})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Tested {formatDate(rec.testedAt)}
                        {rec.labName ? ` · Lab: ${rec.labName}` : ""}
                      </p>
                    </div>
                    <Badge variant="secondary">
                      Fertility: {rec.fertility.fertilityRating}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="water">
          {waterSources.length === 0 ? (
            <EmptyState
              icon={Droplets}
              title="No water sources linked"
              description="Register borewells, canals, reservoirs, or rainwater infrastructure for this farm."
              actionLabel="Manage Water Sources"
              actionHref={`/farms/water-sources?farmId=${farm.id}`}
            />
          ) : (
            <div className="space-y-2">
              {waterSources.map((ws) => (
                <Card key={ws.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{ws.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {ws.sourceType.replace("_", " ")} ·{" "}
                        {ws.capacity.value
                          ? `${ws.capacity.value} ${ws.capacity.unit}`
                          : "Capacity N/A"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        ws.status === "operational" ? "default" : "outline"
                      }
                    >
                      {ws.status}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          {canCreate && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setDocModalOpen(true)}>
                <Plus className="size-4" />
                Attach Document / Image
              </Button>
            </div>
          )}
          {documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No land documents or images"
              description="Attach title deeds, lease agreements, survey maps, or field photos."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {documents.map((doc) => (
                <Card key={doc.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium">
                        {doc.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{doc.category}</Badge>
                        {doc.plotName && (
                          <Badge variant="secondary">{doc.plotName}</Badge>
                        )}
                      </div>
                      <a
                        href={doc.file.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs font-medium text-primary hover:underline"
                      >
                        Open File ↗
                      </a>
                    </div>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${doc.title}`}
                        onClick={() => setDeleteDocTarget(doc)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <FormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        size="xl"
        title={`Edit Farm: ${farm.name}`}
      >
        <div className="max-h-[75vh] overflow-y-auto pr-1">
          <FarmForm
            mode="edit"
            initialFarm={farm}
            managers={managers}
            onSuccess={() => {
              setEditOpen(false);
              router.refresh();
            }}
          />
        </div>
      </FormModal>

      <FormModal
        open={docModalOpen}
        onOpenChange={setDocModalOpen}
        title="Attach Land Document or Photo"
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setDocModalOpen(false)}
            >
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleCreateDocument}>
              {busy ? "Saving..." : "Save Document"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormFieldWrapper id="docTitle" label="Title" required>
            <Input
              id="docTitle"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g. 2026 Lease Deed"
            />
          </FormFieldWrapper>

          <FormFieldWrapper id="docCategory" label="Category">
            <Select
              value={docCategory}
              onValueChange={(val) => {
                if (val) {
                  setDocCategory(
                    val as (typeof LAND_DOCUMENT_CATEGORIES)[number]
                  );
                }
              }}
            >
              <SelectTrigger id="docCategory" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LAND_DOCUMENT_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="docPlot" label="Scope">
            <Select
              value={docPlotId}
              onValueChange={(val) => {
                if (val) setDocPlotId(val);
              }}
            >
              <SelectTrigger id="docPlot" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__farm_level__">Entire Farm</SelectItem>
                {plots.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    Plot: {p.name} ({p.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="docUrl" label="File URL or Upload" required>
            <div className="space-y-2">
              <Input
                id="docUrl"
                value={docUrl}
                onChange={(e) => {
                  setDocUrl(e.target.value);
                  setDocProvider("external");
                }}
                placeholder="https://..."
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline">
                <Upload className="size-3.5" />
                <span>
                  {uploadingDoc
                    ? "Uploading..."
                    : "Upload PDF or Image (<= 10 MB)"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="sr-only"
                  disabled={uploadingDoc}
                  onChange={handleUploadAssetFile}
                />
              </label>
            </div>
          </FormFieldWrapper>
        </div>
      </FormModal>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Farm"
        description={`Delete "${farm.name}"? Deletion is blocked if plots, soil records, water sources, or land documents are still linked.`}
        confirmLabel="Delete Farm"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDeleteFarm}
      />

      <ConfirmDialog
        open={Boolean(deleteDocTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteDocTarget(null);
        }}
        title="Remove Land Document"
        description={
          deleteDocTarget
            ? `Remove "${deleteDocTarget.title}" from this farm?`
            : ""
        }
        confirmLabel="Remove"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDeleteDocument}
      />
    </div>
  );
}
