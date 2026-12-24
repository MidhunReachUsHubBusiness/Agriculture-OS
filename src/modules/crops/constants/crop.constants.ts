export const CROP_CATEGORIES = [
  "cereal",
  "vegetable",
  "fruit",
  "pulse",
  "oilseed",
  "fiber",
  "spice",
  "forage",
  "plantation",
  "other",
] as const;

export type CropCategory = (typeof CROP_CATEGORIES)[number];

export const CROP_STATUSES = ["active", "inactive", "archived"] as const;
export type CropStatus = (typeof CROP_STATUSES)[number];

export const YIELD_UNITS = [
  "kg",
  "tonnes",
  "lbs",
  "bushels",
  "crates",
] as const;

export type YieldUnit = (typeof YIELD_UNITS)[number];

export const WATER_REQUIREMENT_LEVELS = ["low", "moderate", "high"] as const;
export type WaterRequirementLevel = (typeof WATER_REQUIREMENT_LEVELS)[number];

export const RECOMMENDED_STAGE_PRESETS = [
  { stageKey: "land_preparation", label: "Land preparation" },
  { stageKey: "seed_preparation", label: "Seed preparation" },
  { stageKey: "sowing", label: "Sowing" },
  { stageKey: "transplanting", label: "Transplanting" },
  { stageKey: "growing", label: "Growing" },
  { stageKey: "fertilization", label: "Fertilization" },
  { stageKey: "irrigation", label: "Irrigation" },
  { stageKey: "pest_monitoring", label: "Pest monitoring" },
  { stageKey: "harvest_readiness", label: "Harvest readiness" },
  { stageKey: "harvested", label: "Harvested" },
  { stageKey: "completed", label: "Completed" },
] as const;
