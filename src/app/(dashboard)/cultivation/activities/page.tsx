import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { buttonVariants } from "@/components/ui/button";
import { hasPermission } from "@/lib/auth/permissions";
import { resolveCropPageContext } from "@/modules/crops/services/crop-page-guard";
import { listCrops } from "@/modules/crops/services/crop.service";
import { CultivationActivitiesView } from "@/modules/cultivation/components/cultivation-activities-view";
import {
  listCultivationActivities,
  listCultivationCycles,
} from "@/modules/cultivation/services/cultivation.service";
import { listFarms } from "@/modules/farms/services/farm.service";
import { listInventoryItems } from "@/modules/inventory/services/inventory.service";
import { listWarehouses } from "@/modules/warehouses/services/warehouse.service";

export const dynamic = "force-dynamic";

export default async function CultivationActivitiesPage() {
  const access = await resolveCropPageContext("cultivation.view");
  if (!access.authorized) {
    return (
      <ErrorState
        title="Permission Required"
        description={`Missing required permission: ${access.missingPermission}`}
        backHref="/cultivation"
      />
    );
  }

  const [activitiesRes, cyclesRes, farmsRes, cropsRes, invRes, whRes] =
    await Promise.all([
      listCultivationActivities(access.context, { page: 1, limit: 20 }),
      listCultivationCycles(access.context, { page: 1, limit: 100 }),
      hasPermission(access.context.permissions, "farms.view")
        ? listFarms(access.context, { page: 1, limit: 100 })
        : Promise.resolve({ items: [] }),
      hasPermission(access.context.permissions, "crops.view")
        ? listCrops(access.context, { page: 1, limit: 100 })
        : Promise.resolve({ items: [] }),
      hasPermission(access.context.permissions, "inventory.view")
        ? listInventoryItems(access.context, { page: 1, limit: 100 })
        : Promise.resolve({ items: [] }),
      hasPermission(access.context.permissions, "warehouses.view")
        ? listWarehouses(access.context, { page: 1, limit: 100 })
        : Promise.resolve({ items: [] }),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cultivation Activity History"
        description="Chronological log of planting, fertilizer/pesticide applications, irrigation, inspections, disease observations, and growth measurements."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Cultivation", href: "/cultivation" },
          { label: "Activity History" },
        ]}
        actions={
          <Link
            href="/cultivation"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Back to Cultivation Dashboard
          </Link>
        }
      />

      <CultivationActivitiesView
        initialItems={activitiesRes.items}
        initialMeta={activitiesRes.meta}
        cycles={cyclesRes.items}
        farms={farmsRes.items}
        crops={cropsRes.items}
        inventoryItems={invRes.items}
        warehouses={whRes.items}
        canManage={hasPermission(
          access.context.permissions,
          "cultivation.manage"
        )}
      />
    </div>
  );
}
