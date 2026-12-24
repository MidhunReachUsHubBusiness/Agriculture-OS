import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CultivationCostBreakdown } from "../services/finance.service";

export function FinanceCostingView({
  rows,
}: {
  rows: CultivationCostBreakdown[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Cultivation Cost Breakdown & Profitability (Derived from Linked Operational Records)
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-muted/40 text-left uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Cycle / Crop / Farm</th>
                <th className="px-3 py-3 text-right">Seeds</th>
                <th className="px-3 py-3 text-right">Fert / Pest</th>
                <th className="px-3 py-3 text-right">Labour</th>
                <th className="px-3 py-3 text-right">Mach / Fuel</th>
                <th className="px-3 py-3 text-right">Irr / Other</th>
                <th className="px-3 py-3 text-right">Total Cost</th>
                <th className="px-3 py-3 text-right">$/Ha · $/kg</th>
                <th className="px-3 py-3 text-right">Revenue / Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                    No cultivation cycles found.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.cycleId} className="hover:bg-muted/20">
                    <td className="px-3 py-3">
                      <div className="font-medium text-foreground">
                        {r.cycleName}
                      </div>
                      <div className="text-muted-foreground">
                        {r.cropName} · {r.farmName} ({r.areaHectares} ha)
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right">
                      ${r.seedsCost.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      ${(r.fertilizersCost + r.pesticidesCost).toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      ${r.labourCost.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      ${(r.machineryCost + r.fuelCost).toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      ${(r.irrigationCost + r.otherExpenseCost).toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold">
                      ${r.totalCultivationCost.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right text-muted-foreground">
                      <div>${r.costPerHectare.toLocaleString()}/ha</div>
                      <div>${r.costPerUnitKg.toFixed(2)}/kg</div>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="font-medium">
                        ${r.harvestRevenue.toLocaleString()}
                      </div>
                      <Badge
                        variant={r.profitability >= 0 ? "default" : "destructive"}
                        className="mt-0.5 text-[10px]"
                      >
                        {r.profitability >= 0 ? "+" : ""}$
                        {r.profitability.toLocaleString()} ({r.marginPercent}%)
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
