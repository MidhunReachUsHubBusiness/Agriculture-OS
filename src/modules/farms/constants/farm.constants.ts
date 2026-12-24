export const FARM_TYPES = [
  "crop",
  "horticulture",
  "greenhouse",
  "mixed",
  "orchard",
  "livestock",
] as const;

export type FarmType = (typeof FARM_TYPES)[number];

export const FARM_STATUSES = [
  "active",
  "inactive",
  "fallow",
  "archived",
] as const;

export type FarmStatus = (typeof FARM_STATUSES)[number];

export const LAND_OWNERSHIP_TYPES = [
  "owned",
  "leased",
  "shared",
  "cooperative",
] as const;

export type LandOwnershipType = (typeof LAND_OWNERSHIP_TYPES)[number];

export const SOIL_TYPES = [
  "loam",
  "clay",
  "sandy",
  "silt",
  "peat",
  "chalky",
  "clay_loam",
  "sandy_loam",
  "silty_loam",
  "other",
] as const;

export type SoilType = (typeof SOIL_TYPES)[number];

export const PLOT_STATUSES = [
  "available",
  "cultivated",
  "fallow",
  "maintenance",
  "retired",
] as const;

export type PlotStatus = (typeof PLOT_STATUSES)[number];

export const IRRIGATION_TYPES = [
  "drip",
  "sprinkler",
  "flood",
  "rainfed",
  "subsurface",
  "center_pivot",
  "none",
] as const;

export type IrrigationType = (typeof IRRIGATION_TYPES)[number];

export const WATER_SOURCE_TYPES = [
  "borewell",
  "river",
  "canal",
  "reservoir",
  "rainwater_harvest",
  "municipal",
  "pond",
  "spring",
] as const;

export type WaterSourceType = (typeof WATER_SOURCE_TYPES)[number];

export const WATER_SOURCE_STATUSES = [
  "operational",
  "seasonal",
  "maintenance",
  "depleted",
  "decommissioned",
] as const;

export type WaterSourceStatus = (typeof WATER_SOURCE_STATUSES)[number];

export const LAND_DOCUMENT_CATEGORIES = [
  "deed",
  "lease_agreement",
  "survey_map",
  "soil_report",
  "water_permit",
  "farm_photo",
  "plot_photo",
  "other",
] as const;

export type LandDocumentCategory = (typeof LAND_DOCUMENT_CATEGORIES)[number];
