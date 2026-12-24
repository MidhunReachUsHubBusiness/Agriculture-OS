import { Types } from "mongoose";
import { assertPermission, withTenantFilter, type TenantContext } from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import { ConflictError } from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { CropModel, type CropDocument } from "../models/crop.model";
import {
  CropLifecycleTemplateModel,
  type CropLifecycleTemplateDocument,
  type LifecycleStageTemplateItem,
} from "../models/crop-lifecycle-template.model";
import {
  CropVarietyModel,
  type CropVarietyDocument,
} from "../models/crop-variety.model";
import type {
  CropPayloadInput,
  CropVarietyPayloadInput,
  LifecycleTemplatePayloadInput,
} from "../schemas/crop.schema";
import {
  requireTenantCrop,
  requireTenantLifecycleTemplate,
  requireTenantVariety,
} from "./crop-guards";
import type { PaginatedResult, PaginationParams } from "@/types";

export interface CropDTO {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  scientificName: string | null;
  category: CropDocument["category"];
  status: CropDocument["status"];
  description: string | null;
  configuration: CropDocument["configuration"];
  defaultLifecycleTemplateId: string | null;
  imageUrl: string | null;
  varietyCount: number;
  templateCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CropVarietyDTO {
  id: string;
  organizationId: string;
  cropId: string;
  cropName: string;
  cropCode: string;
  name: string;
  code: string;
  maturityDays: number;
  expectedYieldPerHectare: number | null;
  yieldUnit: CropVarietyDocument["yieldUnit"];
  seedRatePerHectareKg: number | null;
  diseaseResistance: string | null;
  qualityTraits: string | null;
  status: CropVarietyDocument["status"];
  notes: string | null;
  createdAt: string;
}

export interface CropLifecycleTemplateDTO {
  id: string;
  organizationId: string;
  cropId: string;
  cropName: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  stages: LifecycleStageTemplateItem[];
  createdAt: string;
}

function serializeCrop(
  doc: CropDocument,
  counts: { varietyCount: number; templateCount: number } = {
    varietyCount: 0,
    templateCount: 0,
  }
): CropDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    name: doc.name,
    code: doc.code,
    scientificName: doc.scientificName ?? null,
    category: doc.category,
    status: doc.status,
    description: doc.description ?? null,
    configuration: {
      defaultDurationDays: doc.configuration?.defaultDurationDays ?? 120,
      idealPhMin: doc.configuration?.idealPhMin ?? null,
      idealPhMax: doc.configuration?.idealPhMax ?? null,
      idealTempMinC: doc.configuration?.idealTempMinC ?? null,
      idealTempMaxC: doc.configuration?.idealTempMaxC ?? null,
      waterRequirementLevel:
        doc.configuration?.waterRequirementLevel ?? "moderate",
      spacingRowCm: doc.configuration?.spacingRowCm ?? null,
      spacingPlantCm: doc.configuration?.spacingPlantCm ?? null,
      defaultYieldPerHectare: doc.configuration?.defaultYieldPerHectare ?? null,
      yieldUnit: doc.configuration?.yieldUnit ?? "tonnes",
      supportsTransplanting: doc.configuration?.supportsTransplanting ?? false,
      recommendedSoilTypes: doc.configuration?.recommendedSoilTypes ?? [],
    },
    defaultLifecycleTemplateId: doc.defaultLifecycleTemplateId
      ? String(doc.defaultLifecycleTemplateId)
      : null,
    imageUrl: doc.imageUrl ?? null,
    varietyCount: counts.varietyCount,
    templateCount: counts.templateCount,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function serializeVariety(
  doc: CropVarietyDocument,
  cropInfo: { name: string; code: string } = { name: "Crop", code: "—" }
): CropVarietyDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    cropId: String(doc.cropId),
    cropName: cropInfo.name,
    cropCode: cropInfo.code,
    name: doc.name,
    code: doc.code,
    maturityDays: doc.maturityDays,
    expectedYieldPerHectare: doc.expectedYieldPerHectare ?? null,
    yieldUnit: doc.yieldUnit,
    seedRatePerHectareKg: doc.seedRatePerHectareKg ?? null,
    diseaseResistance: doc.diseaseResistance ?? null,
    qualityTraits: doc.qualityTraits ?? null,
    status: doc.status,
    notes: doc.notes ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

function serializeTemplate(
  doc: CropLifecycleTemplateDocument,
  cropName = "Crop"
): CropLifecycleTemplateDTO {
  return {
    id: String(doc._id),
    organizationId: String(doc.organizationId),
    cropId: String(doc.cropId),
    cropName,
    name: doc.name,
    description: doc.description ?? null,
    isDefault: doc.isDefault,
    stages: [...doc.stages].sort((a, b) => a.order - b.order),
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listCrops(
  context: TenantContext,
  params: Partial<PaginationParams> & { category?: string; status?: string } = {}
): Promise<PaginatedResult<CropDTO>> {
  assertPermission(context.permissions, "crops.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "createdAt",
    "name",
    "code",
    "category",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.category) filter.category = params.category;
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
      { scientificName: { $regex: escaped, $options: "i" } },
    ];
  }

  const [crops, totalItems] = await Promise.all([
    CropModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    CropModel.countDocuments(filter),
  ]);

  if (crops.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const cropIds = crops.map((c) => c._id);
  const orgObjectId = new Types.ObjectId(context.organizationId);

  const [varietyCounts, templateCounts] = await Promise.all([
    CropVarietyModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { organizationId: orgObjectId, cropId: { $in: cropIds }, deletedAt: null } },
      { $group: { _id: "$cropId", count: { $sum: 1 } } },
    ]),
    CropLifecycleTemplateModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { organizationId: orgObjectId, cropId: { $in: cropIds }, deletedAt: null } },
      { $group: { _id: "$cropId", count: { $sum: 1 } } },
    ]),
  ]);

  const varMap = new Map(varietyCounts.map((v) => [String(v._id), v.count]));
  const tplMap = new Map(templateCounts.map((t) => [String(t._id), t.count]));

  return {
    items: crops.map((c) =>
      serializeCrop(c as CropDocument, {
        varietyCount: varMap.get(String(c._id)) ?? 0,
        templateCount: tplMap.get(String(c._id)) ?? 0,
      })
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getCropById(
  context: TenantContext,
  cropId: string
): Promise<CropDTO> {
  assertPermission(context.permissions, "crops.view");
  await connectToDatabase();

  const crop = await requireTenantCrop(context.organizationId, cropId);
  const [varietyCount, templateCount] = await Promise.all([
    CropVarietyModel.countDocuments(
      withTenantFilter(context.organizationId, { cropId: crop._id })
    ),
    CropLifecycleTemplateModel.countDocuments(
      withTenantFilter(context.organizationId, { cropId: crop._id })
    ),
  ]);

  return serializeCrop(crop, { varietyCount, templateCount });
}

export async function createCrop(
  context: TenantContext,
  input: CropPayloadInput
): Promise<CropDTO> {
  assertPermission(context.permissions, "crops.create");
  await connectToDatabase();

  const existing = await CropModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (existing) {
    throw new ConflictError(`Crop code "${input.code}" already exists`);
  }

  const created = await CropModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    name: input.name.trim(),
    code: input.code,
    scientificName: input.scientificName || null,
    category: input.category,
    status: input.status,
    description: input.description || null,
    configuration: input.configuration,
    imageUrl: input.imageUrl || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: { name: created.name, code: created.code, category: created.category },
  });

  return serializeCrop(created);
}

export async function updateCrop(
  context: TenantContext,
  cropId: string,
  input: CropPayloadInput
): Promise<CropDTO> {
  assertPermission(context.permissions, "crops.update");
  await connectToDatabase();

  const crop = await requireTenantCrop(context.organizationId, cropId);

  if (input.code !== crop.code) {
    const duplicate = await CropModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: crop._id },
        code: input.code,
      })
    ).lean();
    if (duplicate) {
      throw new ConflictError(`Crop code "${input.code}" is already in use`);
    }
  }

  crop.name = input.name.trim();
  crop.code = input.code;
  crop.scientificName = input.scientificName || null;
  crop.category = input.category;
  crop.status = input.status;
  crop.description = input.description || null;
  crop.configuration = {
    defaultDurationDays: input.configuration.defaultDurationDays,
    idealPhMin: input.configuration.idealPhMin ?? null,
    idealPhMax: input.configuration.idealPhMax ?? null,
    idealTempMinC: input.configuration.idealTempMinC ?? null,
    idealTempMaxC: input.configuration.idealTempMaxC ?? null,
    waterRequirementLevel: input.configuration.waterRequirementLevel,
    spacingRowCm: input.configuration.spacingRowCm ?? null,
    spacingPlantCm: input.configuration.spacingPlantCm ?? null,
    defaultYieldPerHectare: input.configuration.defaultYieldPerHectare ?? null,
    yieldUnit: input.configuration.yieldUnit,
    supportsTransplanting: input.configuration.supportsTransplanting,
    recommendedSoilTypes: input.configuration.recommendedSoilTypes,
  };
  crop.imageUrl = input.imageUrl || null;
  crop.updatedBy = new Types.ObjectId(context.userId);
  await crop.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop.update",
    resourceType: "organization",
    resourceId: String(crop._id),
    metadata: { name: crop.name, code: crop.code },
  });

  return getCropById(context, String(crop._id));
}

export async function deleteCrop(
  context: TenantContext,
  cropId: string
): Promise<void> {
  assertPermission(context.permissions, "crops.delete");
  await connectToDatabase();

  const crop = await requireTenantCrop(context.organizationId, cropId);

  const [varietyCount, templateCount, cycleCount] = await Promise.all([
    CropVarietyModel.countDocuments(
      withTenantFilter(context.organizationId, { cropId: crop._id })
    ),
    CropLifecycleTemplateModel.countDocuments(
      withTenantFilter(context.organizationId, { cropId: crop._id })
    ),
    CultivationCycleModel.countDocuments(
      withTenantFilter(context.organizationId, { cropId: crop._id })
    ),
  ]);

  if (varietyCount > 0 || templateCount > 0 || cycleCount > 0) {
    throw new ConflictError(
      `Cannot delete crop "${crop.name}" while linked records exist (${varietyCount} varieties, ${templateCount} templates, ${cycleCount} cultivation cycles).`
    );
  }

  crop.deletedAt = new Date();
  crop.status = "archived";
  crop.updatedBy = new Types.ObjectId(context.userId);
  await crop.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop.delete",
    resourceType: "organization",
    resourceId: String(crop._id),
    metadata: { name: crop.name, code: crop.code },
  });
}

// ============================================================================
// Crop Varieties
// ============================================================================

export async function listCropVarieties(
  context: TenantContext,
  params: Partial<PaginationParams> & { cropId?: string; status?: string } = {}
): Promise<PaginatedResult<CropVarietyDTO>> {
  assertPermission(context.permissions, "crops.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "createdAt",
    "name",
    "maturityDays",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (params.cropId) filter.cropId = new Types.ObjectId(params.cropId);
  if (params.status) filter.status = params.status;
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
    ];
  }

  const [varieties, totalItems] = await Promise.all([
    CropVarietyModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    CropVarietyModel.countDocuments(filter),
  ]);

  if (varieties.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const cropIds = Array.from(
    new Set(varieties.map((v) => String(v.cropId)))
  ).map((id) => new Types.ObjectId(id));
  const crops = await CropModel.find({
    _id: { $in: cropIds },
    organizationId: new Types.ObjectId(context.organizationId),
  })
    .select("name code")
    .lean();
  const cropMap = new Map(
    crops.map((c) => [String(c._id), { name: c.name, code: c.code }])
  );

  return {
    items: varieties.map((v) =>
      serializeVariety(v as CropVarietyDocument, cropMap.get(String(v.cropId)))
    ),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function createCropVariety(
  context: TenantContext,
  input: CropVarietyPayloadInput
): Promise<CropVarietyDTO> {
  assertPermission(context.permissions, "crops.create");
  await connectToDatabase();

  const crop = await requireTenantCrop(context.organizationId, input.cropId);

  const duplicate = await CropVarietyModel.findOne(
    withTenantFilter(context.organizationId, {
      cropId: crop._id,
      code: input.code,
    })
  ).lean();
  if (duplicate) {
    throw new ConflictError(
      `Variety code "${input.code}" already exists for "${crop.name}"`
    );
  }

  const created = await CropVarietyModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    cropId: crop._id,
    name: input.name.trim(),
    code: input.code,
    maturityDays: input.maturityDays,
    expectedYieldPerHectare: input.expectedYieldPerHectare ?? null,
    yieldUnit: input.yieldUnit,
    seedRatePerHectareKg: input.seedRatePerHectareKg ?? null,
    diseaseResistance: input.diseaseResistance || null,
    qualityTraits: input.qualityTraits || null,
    status: input.status,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop_variety.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: { cropId: String(crop._id), name: created.name, code: created.code },
  });

  return serializeVariety(created, { name: crop.name, code: crop.code });
}

export async function updateCropVariety(
  context: TenantContext,
  varietyId: string,
  input: CropVarietyPayloadInput
): Promise<CropVarietyDTO> {
  assertPermission(context.permissions, "crops.update");
  await connectToDatabase();

  const variety = await requireTenantVariety(context.organizationId, varietyId);
  const crop = await requireTenantCrop(context.organizationId, input.cropId);

  if (
    input.code !== variety.code ||
    String(crop._id) !== String(variety.cropId)
  ) {
    const duplicate = await CropVarietyModel.findOne(
      withTenantFilter(context.organizationId, {
        _id: { $ne: variety._id },
        cropId: crop._id,
        code: input.code,
      })
    ).lean();
    if (duplicate) {
      throw new ConflictError(`Variety code "${input.code}" already exists`);
    }
  }

  variety.cropId = crop._id;
  variety.name = input.name.trim();
  variety.code = input.code;
  variety.maturityDays = input.maturityDays;
  variety.expectedYieldPerHectare = input.expectedYieldPerHectare ?? null;
  variety.yieldUnit = input.yieldUnit;
  variety.seedRatePerHectareKg = input.seedRatePerHectareKg ?? null;
  variety.diseaseResistance = input.diseaseResistance || null;
  variety.qualityTraits = input.qualityTraits || null;
  variety.status = input.status;
  variety.notes = input.notes || null;
  variety.updatedBy = new Types.ObjectId(context.userId);
  await variety.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop_variety.update",
    resourceType: "organization",
    resourceId: String(variety._id),
    metadata: { name: variety.name, code: variety.code },
  });

  return serializeVariety(variety, { name: crop.name, code: crop.code });
}

export async function deleteCropVariety(
  context: TenantContext,
  varietyId: string
): Promise<void> {
  assertPermission(context.permissions, "crops.delete");
  await connectToDatabase();

  const variety = await requireTenantVariety(context.organizationId, varietyId);

  const cycleCount = await CultivationCycleModel.countDocuments(
    withTenantFilter(context.organizationId, { varietyId: variety._id })
  );
  if (cycleCount > 0) {
    throw new ConflictError(
      `Cannot delete variety "${variety.name}" because ${cycleCount} cultivation cycle(s) reference it.`
    );
  }

  variety.deletedAt = new Date();
  variety.updatedBy = new Types.ObjectId(context.userId);
  await variety.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop_variety.delete",
    resourceType: "organization",
    resourceId: String(variety._id),
  });
}

// ============================================================================
// Configurable Crop Lifecycle Templates
// ============================================================================

export async function listLifecycleTemplates(
  context: TenantContext,
  cropId?: string
): Promise<CropLifecycleTemplateDTO[]> {
  assertPermission(context.permissions, "crops.view");
  await connectToDatabase();

  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (cropId) filter.cropId = new Types.ObjectId(cropId);

  const templates = await CropLifecycleTemplateModel.find(filter)
    .sort({ isDefault: -1, name: 1 })
    .lean();

  if (templates.length === 0) return [];

  const cropIds = Array.from(
    new Set(templates.map((t) => String(t.cropId)))
  ).map((id) => new Types.ObjectId(id));
  const crops = await CropModel.find({
    _id: { $in: cropIds },
    organizationId: new Types.ObjectId(context.organizationId),
  })
    .select("name")
    .lean();
  const cropMap = new Map(crops.map((c) => [String(c._id), c.name]));

  return templates.map((t) =>
    serializeTemplate(
      t as CropLifecycleTemplateDocument,
      cropMap.get(String(t.cropId))
    )
  );
}

export async function createLifecycleTemplate(
  context: TenantContext,
  input: LifecycleTemplatePayloadInput
): Promise<CropLifecycleTemplateDTO> {
  assertPermission(context.permissions, "crops.create");
  await connectToDatabase();

  const crop = await requireTenantCrop(context.organizationId, input.cropId);

  const duplicate = await CropLifecycleTemplateModel.findOne(
    withTenantFilter(context.organizationId, {
      cropId: crop._id,
      name: input.name.trim(),
    })
  ).lean();
  if (duplicate) {
    throw new ConflictError(
      `Lifecycle template "${input.name}" already exists for "${crop.name}"`
    );
  }

  const orderedStages = [...input.stages]
    .sort((a, b) => a.order - b.order)
    .map((s, idx) => ({
      order: idx + 1,
      stageKey: s.stageKey,
      name: s.name.trim(),
      description: s.description || null,
      estimatedDurationDays: s.estimatedDurationDays,
      offsetStartDay: s.offsetStartDay,
      isRequired: s.isRequired,
      checklistItems: s.checklistItems,
    }));

  const created = await withTransaction(async (session) => {
    if (input.isDefault) {
      await CropLifecycleTemplateModel.updateMany(
        withTenantFilter(context.organizationId, { cropId: crop._id }),
        { $set: { isDefault: false } },
        session ? { session } : undefined
      );
    }

    const [doc] = await CropLifecycleTemplateModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          cropId: crop._id,
          name: input.name.trim(),
          description: input.description || null,
          isDefault: input.isDefault,
          stages: orderedStages,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    if (input.isDefault || !crop.defaultLifecycleTemplateId) {
      await CropModel.updateOne(
        { _id: crop._id },
        { $set: { defaultLifecycleTemplateId: doc._id } },
        session ? { session } : undefined
      );
    }

    return doc;
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop_lifecycle_template.create",
    resourceType: "organization",
    resourceId: String(created._id),
    metadata: { cropId: String(crop._id), name: created.name },
  });

  return serializeTemplate(created, crop.name);
}

export async function updateLifecycleTemplate(
  context: TenantContext,
  templateId: string,
  input: LifecycleTemplatePayloadInput
): Promise<CropLifecycleTemplateDTO> {
  assertPermission(context.permissions, "crops.update");
  await connectToDatabase();

  const template = await requireTenantLifecycleTemplate(
    context.organizationId,
    templateId
  );
  const crop = await requireTenantCrop(context.organizationId, input.cropId);

  const orderedStages = [...input.stages]
    .sort((a, b) => a.order - b.order)
    .map((s, idx) => ({
      order: idx + 1,
      stageKey: s.stageKey,
      name: s.name.trim(),
      description: s.description || null,
      estimatedDurationDays: s.estimatedDurationDays,
      offsetStartDay: s.offsetStartDay,
      isRequired: s.isRequired,
      checklistItems: s.checklistItems,
    }));

  await withTransaction(async (session) => {
    if (input.isDefault) {
      await CropLifecycleTemplateModel.updateMany(
        withTenantFilter(context.organizationId, {
          cropId: crop._id,
          _id: { $ne: template._id },
        }),
        { $set: { isDefault: false } },
        session ? { session } : undefined
      );
      await CropModel.updateOne(
        { _id: crop._id },
        { $set: { defaultLifecycleTemplateId: template._id } },
        session ? { session } : undefined
      );
    }

    template.cropId = crop._id;
    template.name = input.name.trim();
    template.description = input.description || null;
    template.isDefault = input.isDefault;
    template.stages = orderedStages;
    template.updatedBy = new Types.ObjectId(context.userId);
    await template.save(session ? { session } : undefined);
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop_lifecycle_template.update",
    resourceType: "organization",
    resourceId: String(template._id),
    metadata: { name: template.name },
  });

  return serializeTemplate(template, crop.name);
}

export async function deleteLifecycleTemplate(
  context: TenantContext,
  templateId: string
): Promise<void> {
  assertPermission(context.permissions, "crops.delete");
  await connectToDatabase();

  const template = await requireTenantLifecycleTemplate(
    context.organizationId,
    templateId
  );

  const cycleCount = await CultivationCycleModel.countDocuments(
    withTenantFilter(context.organizationId, {
      lifecycleTemplateId: template._id,
    })
  );
  if (cycleCount > 0) {
    throw new ConflictError(
      `Cannot delete lifecycle template "${template.name}" while ${cycleCount} cultivation cycle(s) reference it.`
    );
  }

  template.deletedAt = new Date();
  template.updatedBy = new Types.ObjectId(context.userId);
  await template.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "crop_lifecycle_template.delete",
    resourceType: "organization",
    resourceId: String(template._id),
  });
}
