export const HARVEST_PLAN_STATUSES = [
  "draft",
  "scheduled",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export type HarvestPlanStatus = (typeof HARVEST_PLAN_STATUSES)[number];

export const HARVEST_QUALITY_RATINGS = [
  "excellent",
  "good",
  "fair",
  "poor",
] as const;

export type HarvestQualityRating = (typeof HARVEST_QUALITY_RATINGS)[number];

export const HARVEST_BATCH_STATUSES = [
  "pending_intake",
  "in_storage",
  "quarantined",
  "ready_for_dispatch",
  "dispatched",
  "depleted",
] as const;

export type HarvestBatchStatus = (typeof HARVEST_BATCH_STATUSES)[number];

export const PACKAGING_TYPES = [
  "bulk_loose",
  "jute_sacks",
  "pp_woven_bags",
  "wooden_crates",
  "plastic_crates",
  "cardboard_boxes",
  "bins_totes",
  "pallets",
] as const;

export type PackagingType = (typeof PACKAGING_TYPES)[number];

export const STORAGE_LOCATION_TYPES = [
  "zone",
  "rack",
  "bin",
  "cold_room",
  "silo_cell",
  "pallet_bay",
  "loading_dock",
] as const;

export type StorageLocationType = (typeof STORAGE_LOCATION_TYPES)[number];

export const STORAGE_LOCATION_STATUSES = [
  "active",
  "full",
  "maintenance",
  "inactive",
] as const;

export type StorageLocationStatus = (typeof STORAGE_LOCATION_STATUSES)[number];

export const QUALITY_INSPECTION_OUTCOMES = [
  "passed",
  "conditional",
  "quarantine",
  "rejected",
] as const;

export type QualityInspectionOutcome =
  (typeof QUALITY_INSPECTION_OUTCOMES)[number];

export const WASTAGE_CAUSES = [
  "spoilage",
  "pest_damage",
  "moisture_rot",
  "bruising_handling",
  "transit_damage",
  "temperature_excursion",
  "shrinkage",
  "other",
] as const;

export type WastageCause = (typeof WASTAGE_CAUSES)[number];

export function formatHarvestLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
