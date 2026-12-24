export const EQUIPMENT_CATEGORIES = [
  "tractor",
  "harvester",
  "planter_seeder",
  "sprayer",
  "tiller_plough",
  "irrigation_pump",
  "trailer",
  "utility_vehicle",
  "other",
] as const;

export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];

export const EQUIPMENT_STATUSES = [
  "available",
  "allocated",
  "maintenance",
  "out_of_service",
  "retired",
] as const;

export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const FUEL_TYPES = [
  "diesel",
  "petrol",
  "electric",
  "hybrid",
  "manual",
] as const;

export type FuelType = (typeof FUEL_TYPES)[number];

export const ALLOCATION_STATUSES = [
  "scheduled",
  "active",
  "completed",
  "cancelled",
] as const;

export type AllocationStatus = (typeof ALLOCATION_STATUSES)[number];

export const MAINTENANCE_TYPES = [
  "preventive",
  "scheduled_service",
  "repair",
  "breakdown",
  "inspection",
] as const;

export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number];

export const MAINTENANCE_STATUSES = [
  "scheduled",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export function formatMachineryLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
