export const CULTIVATION_STATUSES = [
  "planned",
  "active",
  "harvest_ready",
  "harvested",
  "completed",
  "cancelled",
] as const;

export type CultivationStatus = (typeof CULTIVATION_STATUSES)[number];

export const CULTIVATION_STAGE_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "skipped",
] as const;

export type CultivationStageStatus =
  (typeof CULTIVATION_STAGE_STATUSES)[number];

export const CULTIVATION_ACTIVITY_TYPES = [
  "planting",
  "fertilizer",
  "pesticide",
  "irrigation",
  "inspection",
  "disease_observation",
  "growth_measurement",
  "other",
] as const;

export type CultivationActivityType =
  (typeof CULTIVATION_ACTIVITY_TYPES)[number];

export const DISEASE_SEVERITIES = [
  "low",
  "moderate",
  "high",
  "critical",
] as const;

export type DiseaseSeverity = (typeof DISEASE_SEVERITIES)[number];
