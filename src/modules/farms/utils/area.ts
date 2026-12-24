export type AreaUnit = "acres" | "hectares";

const HECTARES_PER_ACRE = 0.40468564224;
const ACRES_PER_HECTARE = 1 / HECTARES_PER_ACRE;

export function toHectares(value: number, unit: AreaUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return unit === "hectares"
    ? Number(value.toFixed(6))
    : Number((value * HECTARES_PER_ACRE).toFixed(6));
}

export function fromHectares(hectares: number, targetUnit: AreaUnit): number {
  if (!Number.isFinite(hectares) || hectares < 0) return 0;
  return targetUnit === "hectares"
    ? Number(hectares.toFixed(2))
    : Number((hectares * ACRES_PER_HECTARE).toFixed(2));
}
