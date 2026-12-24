import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));
import { INITIAL_ROLE_MAP, PERMISSIONS } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/lib/utils/errors";
import * as auditService from "@/modules/auth/services/audit.service";
import { CropLifecycleTemplateModel } from "@/modules/crops/models/crop-lifecycle-template.model";
import { CropModel } from "@/modules/crops/models/crop.model";
import { CropVarietyModel } from "@/modules/crops/models/crop-variety.model";
import {
  cropPayloadSchema,
  lifecycleTemplatePayloadSchema,
} from "@/modules/crops/schemas/crop.schema";
import {
  requireTenantLifecycleTemplate,
  requireTenantVariety,
} from "@/modules/crops/services/crop-guards";
import {
  createCrop,
  deleteCrop,
  deleteCropVariety,
  deleteLifecycleTemplate,
  getCropById,
} from "@/modules/crops/services/crop.service";
import { CultivationActivityModel } from "@/modules/cultivation/models/cultivation-activity.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { CultivationStageModel } from "@/modules/cultivation/models/cultivation-stage.model";
import {
  cultivationActivityPayloadSchema,
  cultivationCyclePayloadSchema,
} from "@/modules/cultivation/schemas/cultivation.schema";
import {
  createCultivationCycle,
  deleteCultivationCycle,
  deleteCultivationStage,
  getCultivationCycleById,
  updateCultivationStage,
} from "@/modules/cultivation/services/cultivation.service";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";

describe("Phase 3 - Crop & Cultivation Validation Schemas", () => {
  it("validates crop payload code normalization and pH/temp ranges", () => {
    const valid = cropPayloadSchema.parse({
      name: "Winter Wheat",
      code: "wht-01",
      category: "cereal",
      configuration: {
        defaultDurationDays: 180,
        idealPhMin: 6.0,
        idealPhMax: 7.5,
        idealTempMinC: 5,
        idealTempMaxC: 24,
        waterRequirementLevel: "moderate",
        yieldUnit: "tonnes",
        supportsTransplanting: false,
        recommendedSoilTypes: ["loam", "clay_loam"],
      },
    });
    expect(valid.code).toBe("WHT-01");

    expect(
      cropPayloadSchema.safeParse({
        name: "Invalid pH Crop",
        code: "BAD-PH",
        configuration: {
          defaultDurationDays: 90,
          idealPhMin: 8.0,
          idealPhMax: 5.5,
        },
      }).success
    ).toBe(false);

    expect(
      cropPayloadSchema.safeParse({
        name: "Invalid Temp Crop",
        code: "BAD-TMP",
        configuration: {
          defaultDurationDays: 90,
          idealTempMinC: 30,
          idealTempMaxC: 10,
        },
      }).success
    ).toBe(false);
  });

  it("supports diverse configurable lifecycle templates per crop", () => {
    const directSeededTemplate = lifecycleTemplatePayloadSchema.parse({
      cropId: new Types.ObjectId().toString(),
      name: "Direct-Seeded Cereal Lifecycle",
      isDefault: true,
      stages: [
        {
          order: 1,
          stageKey: "Land Prep",
          name: "Land preparation",
          estimatedDurationDays: 10,
          offsetStartDay: 0,
          isRequired: true,
          checklistItems: ["Seedbed harrowed"],
        },
        {
          order: 2,
          stageKey: "sowing",
          name: "Sowing",
          estimatedDurationDays: 5,
          offsetStartDay: 10,
          isRequired: true,
          checklistItems: [],
        },
      ],
    });
    expect(directSeededTemplate.stages[0].stageKey).toBe("land_prep");

    expect(
      lifecycleTemplatePayloadSchema.safeParse({
        cropId: new Types.ObjectId().toString(),
        name: "Empty Lifecycle",
        stages: [],
      }).success
    ).toBe(false);
  });

  it("validates cultivation cycle dates, area bounds, and activity details", () => {
    expect(
      cultivationCyclePayloadSchema.safeParse({
        farmId: new Types.ObjectId().toString(),
        plotId: new Types.ObjectId().toString(),
        cropId: new Types.ObjectId().toString(),
        name: "Invalid Window",
        code: "CYC-BAD",
        startDate: "2026-06-15",
        expectedHarvestDate: "2026-06-01",
        cultivatedArea: { value: 5, unit: "hectares" },
        expectedYield: { quantity: 10, unit: "tonnes" },
      }).success
    ).toBe(false);

    const disease = cultivationActivityPayloadSchema.parse({
      activityType: "disease_observation",
      title: "Early Blight Scouting",
      performedAt: "2026-05-12",
      details: {
        severity: "moderate",
        affectedAreaPercent: 15,
        symptoms: "Concentric leaf lesions",
        correctiveAction: "Spot fungicide scheduled",
      },
    });
    expect(disease.details.severity).toBe("moderate");
  });
});

describe("Phase 3 - Permissions, Cross-Tenant Isolation & Lifecycle Business Rules", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const orgAId = new Types.ObjectId().toString();
  const orgBId = new Types.ObjectId().toString();
  const userAId = new Types.ObjectId().toString();
  const roleAId = new Types.ObjectId().toString();

  const fullContext: TenantContext = {
    userId: userAId,
    organizationId: orgAId,
    roleId: roleAId,
    roleName: "Farm Manager",
    permissions: [...PERMISSIONS],
  };

  const workerContext: TenantContext = {
    userId: userAId,
    organizationId: orgAId,
    roleId: roleAId,
    roleName: "Field Worker",
    permissions: INITIAL_ROLE_MAP["field-worker"].permissions,
  };

  it("enforces granular crop and cultivation permissions", async () => {
    await expect(
      createCrop(workerContext, {
        name: "Unauthorized Crop",
        code: "NOPE-1",
        category: "cereal",
        status: "active",
        configuration: {
          defaultDurationDays: 100,
          waterRequirementLevel: "moderate",
          yieldUnit: "tonnes",
          supportsTransplanting: false,
          recommendedSoilTypes: [],
        },
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteCultivationCycle(workerContext, new Types.ObjectId().toString())
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks cross-organization access on crops, cycles, and cross-crop linking", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const orgBCrop = {
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      name: "Org B Maize",
      code: "OBM-1",
    };
    vi.spyOn(CropModel, "findOne").mockResolvedValue(orgBCrop as never);

    await expect(
      getCropById(fullContext, String(orgBCrop._id))
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteCrop(fullContext, String(orgBCrop._id))
    ).rejects.toThrow(ForbiddenError);

    const orgBCycle = {
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      name: "Org B Cycle",
    };
    vi.spyOn(CultivationCycleModel, "findOne").mockResolvedValue(
      orgBCycle as never
    );

    await expect(
      getCultivationCycleById(fullContext, String(orgBCycle._id))
    ).rejects.toThrow(ForbiddenError);

    // Variety / Template belonging to Crop A cannot be bound to Crop B
    const cropA = new Types.ObjectId();
    const cropB = new Types.ObjectId();

    vi.spyOn(CropVarietyModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgAId),
      cropId: cropA,
      name: "Roma VF",
    } as never);

    await expect(
      requireTenantVariety(orgAId, new Types.ObjectId().toString(), String(cropB))
    ).rejects.toThrow(ValidationError);

    vi.spyOn(CropLifecycleTemplateModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgAId),
      cropId: cropA,
      name: "Tomato Transplant Workflow",
    } as never);

    await expect(
      requireTenantLifecycleTemplate(
        orgAId,
        new Types.ObjectId().toString(),
        String(cropB)
      )
    ).rejects.toThrow(ValidationError);
  });

  it("prevents cultivation area exceeding remaining plot capacity", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cropId = new Types.ObjectId();

    vi.spyOn(FarmModel, "findOne").mockResolvedValue({
      _id: farmId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Main Estate",
    } as never);

    vi.spyOn(PlotModel, "findOne").mockResolvedValue({
      _id: plotId,
      organizationId: new Types.ObjectId(orgAId),
      farmId,
      name: "North Block",
      areaHectares: 10,
    } as never);

    vi.spyOn(CropModel, "findOne").mockResolvedValue({
      _id: cropId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Soybean",
    } as never);

    vi.spyOn(CultivationCycleModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    vi.spyOn(CultivationCycleModel, "aggregate").mockResolvedValue([
      { allocated: 7.5 },
    ] as never);

    await expect(
      createCultivationCycle(fullContext, {
        farmId: String(farmId),
        plotId: String(plotId),
        cropId: String(cropId),
        name: "Oversized Block Soy",
        code: "CYC-OVR",
        startDate: new Date("2026-05-01"),
        expectedHarvestDate: new Date("2026-09-01"),
        cultivatedArea: { value: 4, unit: "hectares" }, // 7.5 + 4 = 11.5 > 10
        expectedYield: { quantity: 12, unit: "tonnes" },
        status: "active",
      })
    ).rejects.toThrow(ConflictError);
  });

  it("materializes custom lifecycle stages on creation and blocks skipping required stages", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined)
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue(undefined);

    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cropId = new Types.ObjectId();
    const cycleId = new Types.ObjectId();

    vi.spyOn(FarmModel, "findOne").mockResolvedValue({
      _id: farmId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Valley Farm",
    } as never);

    const savePlotSpy = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(PlotModel, "findOne").mockResolvedValue({
      _id: plotId,
      organizationId: new Types.ObjectId(orgAId),
      farmId,
      name: "Block B",
      areaHectares: 15,
      status: "available",
      save: savePlotSpy,
    } as never);

    vi.spyOn(CropModel, "findOne").mockResolvedValue({
      _id: cropId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Processing Tomato",
      category: "vegetable",
    } as never);

    const cycleDoc = {
      _id: cycleId,
      organizationId: new Types.ObjectId(orgAId),
      farmId,
      plotId,
      cropId,
      varietyId: null,
      lifecycleTemplateId: null,
      name: "Spring Tomatoes",
      code: "CYC-TOM-01",
      seasonLabel: "Spring 2026",
      startDate: new Date("2026-04-01"),
      expectedHarvestDate: new Date("2026-07-20"),
      actualHarvestDate: null,
      cultivatedArea: { value: 6, unit: "hectares" },
      cultivatedAreaHectares: 6,
      expectedYield: { quantity: 180, unit: "tonnes" },
      actualYield: { quantity: null, unit: "tonnes" },
      managerMembershipId: null,
      managerUserId: null,
      status: "active",
      notes: null,
      createdAt: new Date(),
    };

    vi.spyOn(CultivationCycleModel, "findOne")
      .mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(null) } as never)
      .mockResolvedValueOnce(cycleDoc as never);

    vi.spyOn(CultivationCycleModel, "aggregate").mockResolvedValue([] as never);
    vi.spyOn(CultivationCycleModel, "create").mockResolvedValue([cycleDoc] as never);
    vi.spyOn(CultivationCycleModel, "countDocuments").mockResolvedValue(1 as never);

    const stageCreateSpy = vi
      .spyOn(CultivationStageModel, "create")
      .mockResolvedValue([] as never);

    // Hydration spies for getCultivationCycleById
    vi.spyOn(FarmModel, "find").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: farmId, name: "Valley Farm" }]),
      }),
    } as never);
    vi.spyOn(PlotModel, "find").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: plotId, name: "Block B" }]),
      }),
    } as never);
    vi.spyOn(CropModel, "find").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([
            { _id: cropId, name: "Processing Tomato", category: "vegetable" },
          ]),
      }),
    } as never);
    vi.spyOn(CultivationStageModel, "find").mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            cultivationCycleId: cycleId,
            name: "Transplanting",
            status: "in_progress",
          },
          {
            cultivationCycleId: cycleId,
            name: "Irrigation",
            status: "pending",
          },
        ]),
      }),
    } as never);

    const created = await createCultivationCycle(fullContext, {
      farmId: String(farmId),
      plotId: String(plotId),
      cropId: String(cropId),
      name: "Spring Tomatoes",
      code: "CYC-TOM-01",
      startDate: new Date("2026-04-01"),
      expectedHarvestDate: new Date("2026-07-20"),
      cultivatedArea: { value: 6, unit: "hectares" },
      expectedYield: { quantity: 180, unit: "tonnes" },
      status: "active",
      customStages: [
        {
          order: 1,
          stageKey: "transplanting",
          name: "Transplanting",
          estimatedDurationDays: 5,
          offsetStartDay: 0,
          isRequired: true,
          checklistItems: ["Check plug moisture"],
        },
        {
          order: 2,
          stageKey: "irrigation",
          name: "Optional Supplemental Irrigation",
          estimatedDurationDays: 20,
          offsetStartDay: 5,
          isRequired: false,
          checklistItems: [],
        },
      ],
    });

    expect(created.name).toBe("Spring Tomatoes");
    expect(stageCreateSpy).toHaveBeenCalledTimes(1);
    const createdPayloads = stageCreateSpy.mock.calls[0][0] as Array<{
      stageKey: string;
      status: string;
      isRequired: boolean;
    }>;
    expect(createdPayloads).toHaveLength(2);
    expect(createdPayloads[0].status).toBe("in_progress");
    expect(createdPayloads[1].status).toBe("pending");
    expect(createdPayloads[1].isRequired).toBe(false);
    expect(savePlotSpy).toHaveBeenCalledTimes(1);

    // Stage workflow guards: required stage cannot be skipped; optional stage can
    vi.spyOn(CultivationCycleModel, "findOne").mockResolvedValue(cycleDoc as never);

    const requiredStageId = new Types.ObjectId();
    vi.spyOn(CultivationStageModel, "findOne").mockResolvedValueOnce({
      _id: requiredStageId,
      organizationId: new Types.ObjectId(orgAId),
      cultivationCycleId: cycleId,
      name: "Transplanting",
      isRequired: true,
      status: "pending",
    } as never);

    await expect(
      updateCultivationStage(
        fullContext,
        String(cycleId),
        String(requiredStageId),
        { status: "skipped" }
      )
    ).rejects.toThrow(ConflictError);

    const optionalStageId = new Types.ObjectId();
    const saveOptionalStage = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(CultivationStageModel, "findOne").mockResolvedValueOnce({
      _id: optionalStageId,
      organizationId: new Types.ObjectId(orgAId),
      cultivationCycleId: cycleId,
      order: 2,
      stageKey: "irrigation",
      name: "Optional Supplemental Irrigation",
      isRequired: false,
      status: "pending",
      checklistItems: [],
      save: saveOptionalStage,
    } as never);

    const skipped = await updateCultivationStage(
      fullContext,
      String(cycleId),
      String(optionalStageId),
      { status: "skipped" }
    );
    expect(skipped.status).toBe("skipped");
    expect(saveOptionalStage).toHaveBeenCalledTimes(1);
  });

  it("blocks deleting crops, varieties, templates, cycles, and stages with linked records", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const cropId = new Types.ObjectId();
    vi.spyOn(CropModel, "findOne").mockResolvedValue({
      _id: cropId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Winter Wheat",
      code: "WHT-01",
    } as never);
    vi.spyOn(CropVarietyModel, "countDocuments").mockResolvedValue(1 as never);
    vi.spyOn(CropLifecycleTemplateModel, "countDocuments").mockResolvedValue(
      0 as never
    );
    vi.spyOn(CultivationCycleModel, "countDocuments").mockResolvedValue(
      0 as never
    );

    await expect(deleteCrop(fullContext, String(cropId))).rejects.toThrow(
      ConflictError
    );

    const varietyId = new Types.ObjectId();
    vi.spyOn(CropVarietyModel, "findOne").mockResolvedValue({
      _id: varietyId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Roma VF",
    } as never);
    vi.spyOn(CultivationCycleModel, "countDocuments").mockResolvedValue(
      2 as never
    );

    await expect(
      deleteCropVariety(fullContext, String(varietyId))
    ).rejects.toThrow(ConflictError);

    const templateId = new Types.ObjectId();
    vi.spyOn(CropLifecycleTemplateModel, "findOne").mockResolvedValue({
      _id: templateId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Standard Wheat Lifecycle",
    } as never);

    await expect(
      deleteLifecycleTemplate(fullContext, String(templateId))
    ).rejects.toThrow(ConflictError);

    // Cycle with activities cannot be deleted
    const cycleId = new Types.ObjectId();
    vi.spyOn(CultivationCycleModel, "findOne").mockResolvedValue({
      _id: cycleId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Planned Wheat",
      status: "planned",
    } as never);
    vi.spyOn(CultivationActivityModel, "countDocuments").mockResolvedValue(
      3 as never
    );

    await expect(
      deleteCultivationCycle(fullContext, String(cycleId))
    ).rejects.toThrow(ConflictError);

    // Stage with activities cannot be removed
    const stageId = new Types.ObjectId();
    vi.spyOn(CultivationStageModel, "findOne").mockResolvedValue({
      _id: stageId,
      organizationId: new Types.ObjectId(orgAId),
      cultivationCycleId: cycleId,
      name: "Sowing",
    } as never);

    await expect(
      deleteCultivationStage(fullContext, String(cycleId), String(stageId))
    ).rejects.toThrow(ConflictError);
  });
});
