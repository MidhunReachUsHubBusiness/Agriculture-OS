import { Types, type HydratedDocument } from "mongoose";
import { assertRecordBelongsToTenant } from "@/lib/auth";
import { NotFoundError, ValidationError } from "@/lib/utils/errors";
import { CropModel, type CropDocument } from "../models/crop.model";
import {
  CropLifecycleTemplateModel,
  type CropLifecycleTemplateDocument,
} from "../models/crop-lifecycle-template.model";
import {
  CropVarietyModel,
  type CropVarietyDocument,
} from "../models/crop-variety.model";

export async function requireTenantCrop(
  organizationId: string,
  cropId: string
): Promise<HydratedDocument<CropDocument>> {
  const crop = await CropModel.findOne({
    _id: new Types.ObjectId(cropId),
    deletedAt: null,
  });
  if (!crop) {
    throw new NotFoundError("Crop not found");
  }
  assertRecordBelongsToTenant(crop.organizationId, organizationId);
  return crop;
}

export async function requireTenantVariety(
  organizationId: string,
  varietyId: string,
  expectedCropId?: string
): Promise<HydratedDocument<CropVarietyDocument>> {
  const variety = await CropVarietyModel.findOne({
    _id: new Types.ObjectId(varietyId),
    deletedAt: null,
  });
  if (!variety) {
    throw new NotFoundError("Crop variety not found");
  }
  assertRecordBelongsToTenant(variety.organizationId, organizationId);
  if (expectedCropId && String(variety.cropId) !== expectedCropId) {
    throw new ValidationError(
      "Selected crop variety does not belong to the selected crop"
    );
  }
  return variety;
}

export async function requireTenantLifecycleTemplate(
  organizationId: string,
  templateId: string,
  expectedCropId?: string
): Promise<HydratedDocument<CropLifecycleTemplateDocument>> {
  const template = await CropLifecycleTemplateModel.findOne({
    _id: new Types.ObjectId(templateId),
    deletedAt: null,
  });
  if (!template) {
    throw new NotFoundError("Crop lifecycle template not found");
  }
  assertRecordBelongsToTenant(template.organizationId, organizationId);
  if (expectedCropId && String(template.cropId) !== expectedCropId) {
    throw new ValidationError(
      "Selected lifecycle template does not belong to the selected crop"
    );
  }
  return template;
}
