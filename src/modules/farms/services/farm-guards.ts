import { Types, type HydratedDocument } from "mongoose";
import { assertRecordBelongsToTenant, withTenantFilter } from "@/lib/auth";
import { NotFoundError, ValidationError } from "@/lib/utils/errors";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { FarmModel, type FarmDocument } from "../models/farm.model";
import { PlotModel, type PlotDocument } from "../models/plot.model";

/**
 * Verifies a farm exists and belongs to the caller's organization.
 */
export async function requireTenantFarm(
  organizationId: string,
  farmId: string
): Promise<HydratedDocument<FarmDocument>> {
  const farm = await FarmModel.findOne({
    _id: new Types.ObjectId(farmId),
    deletedAt: null,
  });

  if (!farm) {
    throw new NotFoundError("Farm not found");
  }
  assertRecordBelongsToTenant(farm.organizationId, organizationId);
  return farm;
}

/**
 * Verifies a plot exists, belongs to the caller's organization,
 * and optionally belongs to a specific parent farm.
 */
export async function requireTenantPlot(
  organizationId: string,
  plotId: string,
  expectedFarmId?: string
): Promise<HydratedDocument<PlotDocument>> {
  const plot = await PlotModel.findOne({
    _id: new Types.ObjectId(plotId),
    deletedAt: null,
  });

  if (!plot) {
    throw new NotFoundError("Plot not found");
  }
  assertRecordBelongsToTenant(plot.organizationId, organizationId);

  if (expectedFarmId && String(plot.farmId) !== expectedFarmId) {
    throw new ValidationError(
      "Selected plot does not belong to the specified parent farm"
    );
  }
  return plot;
}

/**
 * Verifies multiple plot IDs exist inside the organization and belong to the target farm.
 */
export async function requireTenantFarmPlots(
  organizationId: string,
  farmId: string,
  plotIds: string[]
): Promise<Types.ObjectId[]> {
  if (plotIds.length === 0) return [];

  const uniqueIds = Array.from(new Set(plotIds));
  const objectIds = uniqueIds.map((id) => new Types.ObjectId(id));

  const plots = await PlotModel.find(
    withTenantFilter(organizationId, {
      _id: { $in: objectIds },
      farmId: new Types.ObjectId(farmId),
    })
  )
    .select("_id")
    .lean();

  if (plots.length !== uniqueIds.length) {
    throw new ValidationError(
      "One or more linked plots do not exist in this farm and organization"
    );
  }

  return objectIds;
}

/**
 * Verifies an assigned farm manager holds an active membership inside the same organization.
 */
export async function resolveTenantManager(
  organizationId: string,
  managerMembershipId?: string | null
): Promise<{
  managerMembershipId: Types.ObjectId | null;
  managerUserId: Types.ObjectId | null;
}> {
  if (!managerMembershipId) {
    return { managerMembershipId: null, managerUserId: null };
  }

  const membership = await MembershipModel.findOne({
    _id: new Types.ObjectId(managerMembershipId),
    deletedAt: null,
  }).lean();

  if (!membership) {
    throw new NotFoundError("Selected farm manager membership not found");
  }
  assertRecordBelongsToTenant(membership.organizationId, organizationId);

  if (membership.status !== "active") {
    throw new ValidationError(
      "Assigned farm manager must have an active organization membership"
    );
  }

  return {
    managerMembershipId: membership._id,
    managerUserId: membership.userId,
  };
}
