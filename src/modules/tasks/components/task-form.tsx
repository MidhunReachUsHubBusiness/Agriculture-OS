"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper, FormSection } from "@/components/shared/form-field";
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
import type {
  CultivationCycleDTO,
  CultivationStageDTO,
} from "@/modules/cultivation/services/cultivation.service";
import type { FarmDTO } from "@/modules/farms/services/farm.service";
import type { PlotDTO } from "@/modules/farms/services/plot.service";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  formatTaskLabel,
} from "../constants/task.constants";
import {
  createTaskPayloadSchema,
  updateTaskPayloadSchema,
  type CreateTaskPayloadInput,
} from "../schemas/task.schema";
import type {
  FieldTaskDTO,
  TaskTeamMemberOption,
} from "../services/task.service";

export function TaskForm({
  mode,
  initialTask,
  farms,
  plots,
  cycles,
  teamMembers,
  canAssign,
  defaultFarmId,
  defaultPlotId,
  defaultCycleId,
  onSuccess,
  onCancel,
}: {
  mode: "create" | "edit";
  initialTask?: FieldTaskDTO;
  farms: FarmDTO[];
  plots: PlotDTO[];
  cycles: CultivationCycleDTO[];
  teamMembers: TaskTeamMemberOption[];
  canAssign: boolean;
  defaultFarmId?: string;
  defaultPlotId?: string;
  defaultCycleId?: string;
  onSuccess?: (task: FieldTaskDTO) => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [stages, setStages] = useState<CultivationStageDTO[]>([]);
  const [newChecklistLabel, setNewChecklistLabel] = useState("");

  const [defaultDueIso] = useState(() =>
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [defaultStartIso] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const schema =
    mode === "create" ? createTaskPayloadSchema : updateTaskPayloadSchema;

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateTaskPayloadInput>({
    resolver: zodResolver(schema) as unknown as Resolver<CreateTaskPayloadInput>,
    defaultValues: initialTask
      ? {
          title: initialTask.title,
          code: initialTask.code,
          description: initialTask.description ?? "",
          category: initialTask.category,
          priority: initialTask.priority,
          initialMode: initialTask.status === "draft" ? "draft" : "publish",
          farmId: initialTask.farmId,
          plotId: initialTask.plotId,
          cultivationCycleId: initialTask.cultivationCycleId,
          cultivationStageId: initialTask.cultivationStageId,
          assigneeMembershipId: initialTask.assigneeMembershipId,
          supervisorMembershipId: initialTask.supervisorMembershipId,
          dueDate: initialTask.dueDate.slice(0, 10) as unknown as Date,
          scheduledStartAt: initialTask.scheduledStartAt
            ? (initialTask.scheduledStartAt.slice(0, 10) as unknown as Date)
            : null,
          estimatedDurationHours: initialTask.estimatedDurationHours,
          checklistItems: initialTask.checklistItems ?? [],
          notes: initialTask.notes ?? "",
        }
      : {
          title: "",
          code: "",
          description: "",
          category: "irrigation",
          priority: "medium",
          initialMode: "publish",
          farmId: defaultFarmId ?? null,
          plotId: defaultPlotId ?? null,
          cultivationCycleId: defaultCycleId ?? null,
          cultivationStageId: null,
          assigneeMembershipId: null,
          supervisorMembershipId: null,
          dueDate: defaultDueIso as unknown as Date,
          scheduledStartAt: defaultStartIso as unknown as Date,
          estimatedDurationHours: 4,
          checklistItems: [],
          notes: "",
        },
  });

  const selectedCategory = useWatch({ control, name: "category" });
  const selectedPriority = useWatch({ control, name: "priority" });
  const selectedMode = useWatch({ control, name: "initialMode" });
  const selectedFarmId = useWatch({ control, name: "farmId" });
  const selectedPlotId = useWatch({ control, name: "plotId" });
  const selectedCycleId = useWatch({ control, name: "cultivationCycleId" });
  const selectedStageId = useWatch({ control, name: "cultivationStageId" });
  const selectedAssigneeId = useWatch({
    control,
    name: "assigneeMembershipId",
  });
  const selectedSupervisorId = useWatch({
    control,
    name: "supervisorMembershipId",
  });
  const checklistItems = useWatch({ control, name: "checklistItems" }) ?? [];

  const filteredPlots = useMemo(() => {
    if (!selectedFarmId) return plots;
    return plots.filter((p) => p.farmId === selectedFarmId);
  }, [plots, selectedFarmId]);

  const filteredCycles = useMemo(() => {
    return cycles.filter((c) => {
      if (selectedPlotId && c.plotId !== selectedPlotId) return false;
      if (selectedFarmId && c.farmId !== selectedFarmId) return false;
      return true;
    });
  }, [cycles, selectedFarmId, selectedPlotId]);

  useEffect(() => {
    let cancelled = false;
    async function loadStages() {
      if (!selectedCycleId) {
        setStages([]);
        return;
      }
      try {
        const res = await apiFetch<CultivationStageDTO[]>(
          `/api/cultivation/${selectedCycleId}/stages`
        );
        if (!cancelled) setStages(res.data);
      } catch {
        if (!cancelled) setStages([]);
      }
    }

    loadStages();
    return () => {
      cancelled = true;
    };
  }, [selectedCycleId]);

  function handleCycleSelect(nextCycleId: string | null) {
    setValue("cultivationCycleId", nextCycleId, { shouldValidate: true });
    setValue("cultivationStageId", null, { shouldValidate: true });
    if (nextCycleId) {
      const cyc = cycles.find((c) => c.id === nextCycleId);
      if (cyc) {
        setValue("farmId", cyc.farmId, { shouldValidate: true });
        setValue("plotId", cyc.plotId, { shouldValidate: true });
      }
    }
  }

  function addChecklistItem() {
    const trimmed = newChecklistLabel.trim();
    if (!trimmed) return;
    setValue(
      "checklistItems",
      [...checklistItems, { label: trimmed, completed: false }],
      { shouldValidate: true }
    );
    setNewChecklistLabel("");
  }

  async function onSubmit(values: CreateTaskPayloadInput) {
    try {
      const endpoint =
        mode === "create"
          ? "/api/tasks"
          : `/api/tasks/${initialTask?.id ?? ""}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await apiFetch<FieldTaskDTO>(endpoint, {
        method,
        body: JSON.stringify(values),
      });
      toast.success(
        mode === "create"
          ? "Operational task created"
          : "Task details updated"
      );
      if (onSuccess) {
        onSuccess(res.data);
      } else {
        router.push(`/tasks/${res.data.id}`);
        router.refresh();
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save field task"
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <FormSection
        title="Task Definition & Urgency"
        description="Define clear field instructions, category classification, priority, and deadline."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormFieldWrapper
            id="task-title"
            label="Task Title"
            required
            error={errors.title?.message}
          >
            <Input
              id="task-title"
              placeholder="e.g., Drip Line Pressure Check & Irrigation"
              {...register("title")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-code"
            label="Task Code"
            required
            hint="Unique uppercase ID (e.g., TSK-2026-004)"
            error={errors.code?.message}
          >
            <Input
              id="task-code"
              disabled={mode === "edit"}
              placeholder="TSK-2026-004"
              {...register("code")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-category"
            label="Operational Category"
            required
            hint="Syncs directly to Cultivation Activity on completion if linked"
            error={errors.category?.message}
          >
            <Select
              value={selectedCategory}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "category",
                    val as CreateTaskPayloadInput["category"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="task-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {formatTaskLabel(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-priority"
            label="Priority"
            required
            error={errors.priority?.message}
          >
            <Select
              value={selectedPriority}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "priority",
                    val as CreateTaskPayloadInput["priority"],
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="task-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {formatTaskLabel(p)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-start"
            label="Scheduled Start"
            error={errors.scheduledStartAt?.message}
          >
            <Input
              id="task-start"
              type="date"
              {...register("scheduledStartAt")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-due"
            label="Deadline (Due Date)"
            required
            error={errors.dueDate?.message}
          >
            <Input id="task-due" type="date" {...register("dueDate")} />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-hours"
            label="Estimated Effort (Hours)"
            error={errors.estimatedDurationHours?.message}
          >
            <Input
              id="task-hours"
              type="number"
              step="0.5"
              min="0.5"
              {...register("estimatedDurationHours")}
            />
          </FormFieldWrapper>

          {mode === "create" && (
            <FormFieldWrapper
              id="task-mode"
              label="Workflow Publishing"
              hint="Save as Draft or publish into active queue"
            >
              <Select
                value={selectedMode}
                onValueChange={(val) => {
                  if (val === "draft" || val === "publish") {
                    setValue("initialMode", val, { shouldValidate: true });
                  }
                }}
              >
                <SelectTrigger id="task-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="publish">
                    Publish Immediately (Pending / Assigned)
                  </SelectItem>
                  <SelectItem value="draft">Save as Draft</SelectItem>
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}
        </div>

        <FormFieldWrapper
          id="task-desc"
          label="Field Instructions & Safety Notes"
          error={errors.description?.message}
        >
          <Textarea
            id="task-desc"
            rows={3}
            placeholder="Step-by-step operating instructions, input dosage targets, PPE precautions..."
            {...register("description")}
          />
        </FormFieldWrapper>
      </FormSection>

      <FormSection
        title="Operational Location & Cultivation Links"
        description="Link this work order to a farm, plot, active cultivation cycle, or specific lifecycle stage."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormFieldWrapper id="task-farm" label="Farm (optional)">
            <Select
              value={selectedFarmId ?? "none"}
              onValueChange={(val) => {
                if (val) {
                  const nextFarm = val === "none" ? null : val;
                  setValue("farmId", nextFarm, { shouldValidate: true });
                  if (nextFarm) {
                    const currentPlot = plots.find(
                      (p) => p.id === selectedPlotId
                    );
                    if (currentPlot && currentPlot.farmId !== nextFarm) {
                      setValue("plotId", null);
                      setValue("cultivationCycleId", null);
                      setValue("cultivationStageId", null);
                    }
                  }
                }
              }}
            >
              <SelectTrigger id="task-farm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">General / Organization-wide</SelectItem>
                {farms.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name} ({f.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper id="task-plot" label="Land Plot (optional)">
            <Select
              value={selectedPlotId ?? "none"}
              onValueChange={(val) => {
                if (val) {
                  const nextPlot = val === "none" ? null : val;
                  setValue("plotId", nextPlot, { shouldValidate: true });
                  if (nextPlot) {
                    const plt = plots.find((p) => p.id === nextPlot);
                    if (plt) {
                      setValue("farmId", plt.farmId, { shouldValidate: true });
                    }
                  }
                }
              }}
            >
              <SelectTrigger id="task-plot">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">All / No specific plot</SelectItem>
                {filteredPlots.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.farmName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-cycle"
            label="Cultivation Cycle (optional)"
            hint="Completed tasks update the linked cycle's activity history"
          >
            <Select
              value={selectedCycleId ?? "none"}
              onValueChange={(val) => {
                if (val) handleCycleSelect(val === "none" ? null : val);
              }}
            >
              <SelectTrigger id="task-cycle">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not tied to a cycle</SelectItem>
                {filteredCycles.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.cropName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>

          <FormFieldWrapper
            id="task-stage"
            label="Lifecycle Stage (optional)"
          >
            <Select
              value={selectedStageId ?? "none"}
              disabled={!selectedCycleId || stages.length === 0}
              onValueChange={(val) => {
                if (val) {
                  setValue("cultivationStageId", val === "none" ? null : val, {
                    shouldValidate: true,
                  });
                }
              }}
            >
              <SelectTrigger id="task-stage">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Cross-stage / Cycle-wide</SelectItem>
                {stages.map((st) => (
                  <SelectItem key={st.id} value={st.id}>
                    {st.order}. {st.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
        </div>
      </FormSection>

      <FormSection
        title="Worker Assignment & Verification Checklist"
        description="Assign to a field worker or leave unassigned in Pending queue, plus define verifiable field check steps."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {mode === "create" && canAssign && (
            <FormFieldWrapper
              id="task-assignee"
              label="Assign Field Worker (optional)"
            >
              <Select
                value={selectedAssigneeId ?? "none"}
                onValueChange={(val) => {
                  if (val) {
                    setValue(
                      "assigneeMembershipId",
                      val === "none" ? null : val,
                      { shouldValidate: true }
                    );
                  }
                }}
              >
                <SelectTrigger id="task-assignee">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Leave Unassigned (Pending)</SelectItem>
                  {teamMembers.map((m) => (
                    <SelectItem key={m.membershipId} value={m.membershipId}>
                      {m.name} ({m.roleName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormFieldWrapper>
          )}

          <FormFieldWrapper
            id="task-supervisor"
            label="Reviewing Supervisor (optional)"
          >
            <Select
              value={selectedSupervisorId ?? "none"}
              onValueChange={(val) => {
                if (val) {
                  setValue(
                    "supervisorMembershipId",
                    val === "none" ? null : val,
                    { shouldValidate: true }
                  );
                }
              }}
            >
              <SelectTrigger id="task-supervisor">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Any authorized supervisor</SelectItem>
                {teamMembers.map((m) => (
                  <SelectItem key={m.membershipId} value={m.membershipId}>
                    {m.name} ({m.roleName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-60">
              <FormFieldWrapper
                id="task-new-chk"
                label="Operational Checklist Steps"
              >
                <Input
                  id="task-new-chk"
                  value={newChecklistLabel}
                  onChange={(e) => setNewChecklistLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addChecklistItem();
                    }
                  }}
                  placeholder="e.g., Calibrate nozzle flow, Inspect end caps..."
                />
              </FormFieldWrapper>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={addChecklistItem}
            >
              <Plus className="size-4" />
              Add Check
            </Button>
          </div>

          {checklistItems.length > 0 && (
            <div className="space-y-1.5 rounded-lg border p-3 bg-muted/20">
              {checklistItems.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span>
                    {idx + 1}. {item.label}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() =>
                      setValue(
                        "checklistItems",
                        checklistItems.filter((_, i) => i !== idx),
                        { shouldValidate: true }
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <FormFieldWrapper
          id="task-notes"
          label="Supervisor Remarks"
          error={errors.notes?.message}
        >
          <Textarea id="task-notes" rows={2} {...register("notes")} />
        </FormFieldWrapper>
      </FormSection>

      <div className="flex items-center justify-end gap-3 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => (onCancel ? onCancel() : router.back())}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          <Save className="size-4" />
          {isSubmitting
            ? "Saving..."
            : mode === "create"
              ? "Create Operational Task"
              : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
