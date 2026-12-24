import type { CultivationActivityType } from "@/modules/cultivation/constants/cultivation.constants";

export const TASK_STATUSES = [
  "draft",
  "pending",
  "assigned",
  "in_progress",
  "completed",
  "verified",
  "rejected",
  "cancelled",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_CATEGORIES = [
  "land_preparation",
  "planting",
  "fertilization",
  "pesticide",
  "irrigation",
  "scouting",
  "inspection",
  "disease_observation",
  "growth_measurement",
  "maintenance",
  "harvest_prep",
  "other",
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const TASK_HISTORY_EVENTS = [
  "created",
  "updated",
  "assigned",
  "reassigned",
  "status_changed",
  "submitted_for_verification",
  "verified",
  "rejected",
  "cancelled",
  "attachment_added",
  "attachment_removed",
  "problem_reported",
  "cultivation_activity_synced",
] as const;

export type TaskHistoryEventType = (typeof TASK_HISTORY_EVENTS)[number];

export const TASK_CATEGORY_TO_ACTIVITY_TYPE: Record<
  TaskCategory,
  CultivationActivityType
> = {
  land_preparation: "other",
  planting: "planting",
  fertilization: "fertilizer",
  pesticide: "pesticide",
  irrigation: "irrigation",
  scouting: "inspection",
  inspection: "inspection",
  disease_observation: "disease_observation",
  growth_measurement: "growth_measurement",
  maintenance: "other",
  harvest_prep: "inspection",
  other: "other",
};

export const TASK_ALLOWED_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
  draft: ["pending", "assigned", "cancelled"],
  pending: ["assigned", "in_progress", "completed", "cancelled"],
  assigned: ["in_progress", "completed", "cancelled", "pending"],
  in_progress: ["completed", "cancelled", "assigned", "pending"],
  completed: ["verified", "rejected", "in_progress"],
  rejected: ["in_progress", "completed", "assigned", "cancelled"],
  verified: [],
  cancelled: [],
};

export function formatTaskLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
