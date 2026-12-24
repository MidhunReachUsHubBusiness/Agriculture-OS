import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { disconnectFromDatabase } from "../lib/db/connection";
import { registerUser } from "../modules/auth/services/auth.service";
import { UserModel } from "../modules/auth/models/user.model";
import { OrganizationModel } from "../modules/organizations/models/organization.model";
import { RoleModel } from "../modules/organizations/models/role.model";
import { MembershipModel } from "../modules/organizations/models/membership.model";
import { createOrganization } from "../modules/organizations/services/organization.service";
import { FarmModel } from "../modules/farms/models/farm.model";
import { PlotModel } from "../modules/farms/models/plot.model";
import { SoilRecordModel } from "../modules/farms/models/soil-record.model";
import { WaterSourceModel } from "../modules/farms/models/water-source.model";
import { LandDocumentModel } from "../modules/farms/models/land-document.model";
import { toHectares } from "../modules/farms/utils/area";
import { CropModel } from "../modules/crops/models/crop.model";
import { CropVarietyModel } from "../modules/crops/models/crop-variety.model";
import { CropLifecycleTemplateModel } from "../modules/crops/models/crop-lifecycle-template.model";
import { CultivationCycleModel } from "../modules/cultivation/models/cultivation-cycle.model";
import { CultivationStageModel } from "../modules/cultivation/models/cultivation-stage.model";
import { CultivationActivityModel } from "../modules/cultivation/models/cultivation-activity.model";
import { FieldTaskModel } from "../modules/tasks/models/field-task.model";
import { TaskHistoryModel } from "../modules/tasks/models/task-history.model";
import { WarehouseModel } from "../modules/warehouses/models/warehouse.model";
import { InventoryCategoryModel } from "../modules/inventory/models/inventory-category.model";
import { InventoryItemModel } from "../modules/inventory/models/inventory-item.model";
import { InventoryBatchModel } from "../modules/inventory/models/inventory-batch.model";
import { InventoryTransactionModel } from "../modules/inventory/models/inventory-transaction.model";
import { SupplierModel } from "../modules/purchasing/models/supplier.model";
import { PurchaseOrderModel } from "../modules/purchasing/models/purchase-order.model";
import { PurchaseOrderItemModel } from "../modules/purchasing/models/purchase-order-item.model";
import { GoodsReceiptModel } from "../modules/purchasing/models/goods-receipt.model";
import { EmployeeModel } from "../modules/workforce/models/employee.model";
import { AttendanceModel } from "../modules/workforce/models/attendance.model";
import { LeaveModel } from "../modules/workforce/models/leave.model";
import { WageRecordModel } from "../modules/workforce/models/wage-record.model";
import { EquipmentModel } from "../modules/machinery/models/equipment.model";
import { EquipmentAllocationModel } from "../modules/machinery/models/equipment-allocation.model";
import { MaintenanceRecordModel } from "../modules/machinery/models/maintenance-record.model";
import { FuelRecordModel } from "../modules/machinery/models/fuel-record.model";
import { StorageLocationModel } from "../modules/warehouses/models/storage-location.model";
import { ProductGradeModel } from "../modules/harvest/models/product-grade.model";
import { HarvestPlanModel } from "../modules/harvest/models/harvest-plan.model";
import { HarvestRecordModel } from "../modules/harvest/models/harvest-record.model";
import { HarvestBatchModel } from "../modules/harvest/models/harvest-batch.model";
import { QualityInspectionModel } from "../modules/harvest/models/quality-inspection.model";
import { WastageRecordModel } from "../modules/harvest/models/wastage-record.model";

function loadEnvLocalIfPresent() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function ensureUser(input: {
  name: string;
  email: string;
  password: string;
  jobTitle: string;
}) {
  const existing = await UserModel.findOne({
    email: input.email.toLowerCase(),
    deletedAt: null,
  });
  if (existing) return existing;

  const created = await registerUser({
    name: input.name,
    email: input.email,
    password: input.password,
    jobTitle: input.jobTitle,
  });

  const doc = await UserModel.findById(created.id);
  if (!doc) throw new Error(`Failed to load seeded user ${input.email}`);
  return doc;
}

async function ensureOrg(
  ownerId: string,
  slug: string,
  payload: Parameters<typeof createOrganization>[1]
) {
  const existing = await OrganizationModel.findOne({
    slug,
    deletedAt: null,
  });
  if (existing) return existing;

  const created = await createOrganization(ownerId, payload);
  const doc = await OrganizationModel.findById(created.id);
  if (!doc) throw new Error(`Failed to load seeded organization ${slug}`);
  return doc;
}

async function ensureMembership(
  organizationId: mongoose.Types.ObjectId,
  userId: mongoose.Types.ObjectId,
  roleSlug: string
) {
  const role = await RoleModel.findOne({
    organizationId,
    slug: roleSlug,
    deletedAt: null,
  });
  if (!role) {
    throw new Error(`Role "${roleSlug}" not found in organization ${organizationId}`);
  }

  const existing = await MembershipModel.findOne({
    organizationId,
    userId,
    deletedAt: null,
  });
  if (existing) return existing;

  return MembershipModel.create({
    organizationId,
    userId,
    roleId: role._id,
    status: "active",
    joinedAt: new Date(),
  });
}

async function seedFarmAssets(params: {
  organizationId: mongoose.Types.ObjectId;
  managerMembershipId: mongoose.Types.ObjectId;
  managerUserId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  code: string;
  name: string;
  city: string;
  state: string;
  totalHectares: number;
}) {
  let farm = await FarmModel.findOne({
    organizationId: params.organizationId,
    code: params.code,
    deletedAt: null,
  });

  if (!farm) {
    farm = await FarmModel.create({
      organizationId: params.organizationId,
      name: params.name,
      code: params.code,
      farmType: "crop",
      status: "active",
      totalArea: { value: params.totalHectares, unit: "hectares" },
      totalAreaHectares: toHectares(params.totalHectares, "hectares"),
      location: {
        addressLine1: "480 Orchard Ridge Road",
        city: params.city,
        state: params.state,
        country: "United States",
        climateZone: "Mediterranean / Temperate",
        coordinates: { latitude: 36.7378, longitude: -119.7871 },
      },
      managerMembershipId: params.managerMembershipId,
      managerUserId: params.managerUserId,
      ownership: {
        type: "owned",
        ownerEntityName: "Green Valley Holdings LLC",
        currency: "USD",
      },
      createdBy: params.createdBy,
      updatedBy: params.createdBy,
    });
  }

  const existingPlot = await PlotModel.findOne({
    organizationId: params.organizationId,
    farmId: farm._id,
    code: `${params.code}-P1`,
    deletedAt: null,
  });

  const plot =
    existingPlot ??
    (await PlotModel.create({
      organizationId: params.organizationId,
      farmId: farm._id,
      name: `${params.name} - North Block`,
      code: `${params.code}-P1`,
      area: { value: 45, unit: "hectares" },
      areaHectares: toHectares(45, "hectares"),
      soilType: "loam",
      status: "available",
      irrigationType: "drip",
      gpsCenter: { latitude: 36.7401, longitude: -119.789 },
      boundaries: {
        description: "North irrigation perimeter along canal road",
        shapeType: "rectangle",
        coordinates: [
          { lat: 36.741, lng: -119.791 },
          { lat: 36.741, lng: -119.787 },
          { lat: 36.739, lng: -119.787 },
          { lat: 36.739, lng: -119.791 },
        ],
        elevationMeters: 92,
        slopePercent: 1.5,
      },
      ownership: { type: "owned" },
      utilizationHistory: [
        {
          periodLabel: "2026 Spring Cycle",
          usageType: "soil_restoration",
          cropOrActivity: "Cover Crop (Crimson Clover)",
          startedAt: new Date("2026-02-01"),
          endedAt: new Date("2026-05-15"),
          yieldSummary: "Biomass incorporated (+0.4% SOM)",
          recordedBy: params.createdBy,
          recordedAt: new Date(),
        },
      ],
      createdBy: params.createdBy,
      updatedBy: params.createdBy,
    }));

  const soilCount = await SoilRecordModel.countDocuments({
    organizationId: params.organizationId,
    farmId: farm._id,
    deletedAt: null,
  });
  if (soilCount === 0) {
    await SoilRecordModel.create({
      organizationId: params.organizationId,
      farmId: farm._id,
      plotId: plot._id,
      testedAt: new Date("2026-04-10"),
      sampleCode: `${params.code}-SOIL-01`,
      labName: "Valley Agronomy Labs",
      sampleDepthCm: 30,
      soilType: "loam",
      phLevel: 6.6,
      organicMatterPercent: 3.4,
      fertility: {
        nitrogenPpm: 42,
        phosphorusPpm: 36,
        potassiumPpm: 185,
        cec: 16.5,
        ecDsM: 0.7,
        moisturePercent: 24,
        fertilityRating: "optimal",
      },
      recommendations: "Maintain balanced drip fertigation prior to planting.",
      createdBy: params.createdBy,
      updatedBy: params.createdBy,
    });
  }

  const waterCount = await WaterSourceModel.countDocuments({
    organizationId: params.organizationId,
    farmId: farm._id,
    deletedAt: null,
  });
  if (waterCount === 0) {
    await WaterSourceModel.create({
      organizationId: params.organizationId,
      farmId: farm._id,
      plotIds: [plot._id],
      name: "North Borewell Station #1",
      sourceType: "borewell",
      status: "operational",
      capacity: { value: 2500, unit: "cubic_meters" },
      flowRate: { value: 420, unit: "lpm" },
      waterQuality: {
        ph: 7.1,
        tdsPpm: 310,
        salinityStatus: "fresh",
        lastTestedAt: new Date("2026-05-01"),
      },
      gpsLocation: { latitude: 36.7405, longitude: -119.7885 },
      permitNumber: "WTR-CA-8812",
      createdBy: params.createdBy,
      updatedBy: params.createdBy,
    });
  }

  const docCount = await LandDocumentModel.countDocuments({
    organizationId: params.organizationId,
    farmId: farm._id,
    deletedAt: null,
  });
  if (docCount === 0) {
    await LandDocumentModel.create({
      organizationId: params.organizationId,
      farmId: farm._id,
      plotId: plot._id,
      title: `${params.name} Topographic Survey`,
      category: "survey_map",
      file: {
        url: "https://example.com/documents/sample-survey-map.pdf",
        provider: "external",
        mimeType: "application/pdf",
        originalFilename: "sample-survey-map.pdf",
      },
      issuedAt: new Date("2026-01-15"),
      createdBy: params.createdBy,
      updatedBy: params.createdBy,
    });
  }

  return { farm, plot };
}

async function seedCropsAndCultivation(params: {
  organizationId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  plotId: mongoose.Types.ObjectId;
  managerMembershipId: mongoose.Types.ObjectId;
  managerUserId: mongoose.Types.ObjectId;
  actorName: string;
}) {
  let wheat = await CropModel.findOne({
    organizationId: params.organizationId,
    code: "WHEAT-HRW",
    deletedAt: null,
  });

  if (!wheat) {
    wheat = await CropModel.create({
      organizationId: params.organizationId,
      name: "Winter Wheat",
      code: "WHEAT-HRW",
      scientificName: "Triticum aestivum",
      category: "cereal",
      status: "active",
      description: "High-protein hard red winter wheat suited for loamy irrigated blocks.",
      configuration: {
        defaultDurationDays: 145,
        idealPhMin: 6.0,
        idealPhMax: 7.2,
        idealTempMinC: 10,
        idealTempMaxC: 26,
        waterRequirementLevel: "moderate",
        spacingRowCm: 18,
        spacingPlantCm: 5,
        defaultYieldPerHectare: 6.5,
        yieldUnit: "tonnes",
        supportsTransplanting: false,
        recommendedSoilTypes: ["loam", "clay_loam"],
      },
    });
  }

  let tomato = await CropModel.findOne({
    organizationId: params.organizationId,
    code: "TOM-ROMA",
    deletedAt: null,
  });

  if (!tomato) {
    tomato = await CropModel.create({
      organizationId: params.organizationId,
      name: "Processing Tomato",
      code: "TOM-ROMA",
      scientificName: "Solanum lycopersicum",
      category: "vegetable",
      status: "active",
      description: "Drip-irrigated processing tomato using nursery transplanting.",
      configuration: {
        defaultDurationDays: 105,
        idealPhMin: 6.0,
        idealPhMax: 6.8,
        idealTempMinC: 18,
        idealTempMaxC: 32,
        waterRequirementLevel: "high",
        spacingRowCm: 150,
        spacingPlantCm: 45,
        defaultYieldPerHectare: 72,
        yieldUnit: "tonnes",
        supportsTransplanting: true,
        recommendedSoilTypes: ["loam", "sandy_loam"],
      },
    });
  }

  const wheatVariety =
    (await CropVarietyModel.findOne({
      organizationId: params.organizationId,
      cropId: wheat._id,
      code: "HRW-44",
      deletedAt: null,
    })) ??
    (await CropVarietyModel.create({
      organizationId: params.organizationId,
      cropId: wheat._id,
      name: "Apex Gold HRW-44",
      code: "HRW-44",
      maturityDays: 140,
      expectedYieldPerHectare: 7.2,
      yieldUnit: "tonnes",
      seedRatePerHectareKg: 120,
      diseaseResistance: "Stripe rust & powdery mildew tolerant",
      qualityTraits: "13.5% protein milling grade",
      status: "active",
    }));

  await CropVarietyModel.findOneAndUpdate(
    { organizationId: params.organizationId, cropId: tomato._id, code: "ROM-82" },
    {
      $setOnInsert: {
        organizationId: params.organizationId,
        cropId: tomato._id,
        name: "Roma VFN Hybrid",
        code: "ROM-82",
        maturityDays: 95,
        expectedYieldPerHectare: 78,
        yieldUnit: "tonnes",
        seedRatePerHectareKg: 0.4,
        diseaseResistance: "Verticillium, Fusarium, Nematode resistant",
        qualityTraits: "High Brix (5.4%) paste variety",
        status: "active",
      },
    },
    { upsert: true }
  );

  // Distinct configurable lifecycle templates per crop!
  const wheatTemplate =
    (await CropLifecycleTemplateModel.findOne({
      organizationId: params.organizationId,
      cropId: wheat._id,
      name: "Direct-Seeded Winter Cereal",
      deletedAt: null,
    })) ??
    (await CropLifecycleTemplateModel.create({
      organizationId: params.organizationId,
      cropId: wheat._id,
      name: "Direct-Seeded Winter Cereal",
      description: "5-stage direct-sown cereal workflow without transplanting",
      isDefault: true,
      stages: [
        { order: 1, stageKey: "land_preparation", name: "Land preparation", estimatedDurationDays: 10, offsetStartDay: 0, isRequired: true, checklistItems: ["Deep tillage", "Seedbed leveling"] },
        { order: 2, stageKey: "sowing", name: "Sowing", estimatedDurationDays: 7, offsetStartDay: 10, isRequired: true, checklistItems: ["Calibrate seed drill", "Basal NPK application"] },
        { order: 3, stageKey: "growing", name: "Tillering & Vegetative Growth", estimatedDurationDays: 75, offsetStartDay: 17, isRequired: true, checklistItems: ["Top-dress nitrogen", "Weed scouting"] },
        { order: 4, stageKey: "harvest_readiness", name: "Grain Filling & Harvest Readiness", estimatedDurationDays: 35, offsetStartDay: 92, isRequired: true, checklistItems: ["Check grain moisture <= 14%"] },
        { order: 5, stageKey: "harvested", name: "Harvested", estimatedDurationDays: 14, offsetStartDay: 127, isRequired: true, checklistItems: ["Combine harvest & weigh"] },
      ],
    }));

  await CropModel.updateOne(
    { _id: wheat._id },
    { $set: { defaultLifecycleTemplateId: wheatTemplate._id } }
  );

  const tomatoTemplate =
    (await CropLifecycleTemplateModel.findOne({
      organizationId: params.organizationId,
      cropId: tomato._id,
      name: "Nursery Transplanted Drip Crop",
      deletedAt: null,
    })) ??
    (await CropLifecycleTemplateModel.create({
      organizationId: params.organizationId,
      cropId: tomato._id,
      name: "Nursery Transplanted Drip Crop",
      description: "7-stage nursery & drip-fertigation workflow including transplanting",
      isDefault: true,
      stages: [
        { order: 1, stageKey: "seed_preparation", name: "Seed & Nursery Preparation", estimatedDurationDays: 21, offsetStartDay: 0, isRequired: true, checklistItems: ["Plug tray seeding", "Hardening off"] },
        { order: 2, stageKey: "land_preparation", name: "Raised Bed & Drip Setup", estimatedDurationDays: 7, offsetStartDay: 14, isRequired: true, checklistItems: ["Lay drip tape", "Install mulch film"] },
        { order: 3, stageKey: "transplanting", name: "Transplanting", estimatedDurationDays: 5, offsetStartDay: 21, isRequired: true, checklistItems: ["Transplant seedlings", "Starter root drench"] },
        { order: 4, stageKey: "fertilization", name: "Flowering & Fertigation", estimatedDurationDays: 35, offsetStartDay: 26, isRequired: true, checklistItems: ["Calcium nitrate injection", "Foliar boron check"] },
        { order: 5, stageKey: "pest_monitoring", name: "Fruit Set & Pest Scouting", estimatedDurationDays: 25, offsetStartDay: 61, isRequired: true, checklistItems: ["Whitefly trap count", "Blight inspection"] },
        { order: 6, stageKey: "harvest_readiness", name: "Ripening & Harvest Readiness", estimatedDurationDays: 10, offsetStartDay: 86, isRequired: true, checklistItems: ["Brix sampling"] },
        { order: 7, stageKey: "completed", name: "Harvest & Field Cleanup", estimatedDurationDays: 10, offsetStartDay: 96, isRequired: true, checklistItems: ["Pick & grade crates"] },
      ],
    }));

  await CropModel.updateOne(
    { _id: tomato._id },
    { $set: { defaultLifecycleTemplateId: tomatoTemplate._id } }
  );

  const existingCycle = await CultivationCycleModel.findOne({
    organizationId: params.organizationId,
    code: "CYC-2026-W01",
    deletedAt: null,
  });

  if (!existingCycle) {
    const startDate = new Date("2026-09-15");
    const cycle = await CultivationCycleModel.create({
      organizationId: params.organizationId,
      farmId: params.farmId,
      plotId: params.plotId,
      cropId: wheat._id,
      varietyId: wheatVariety._id,
      lifecycleTemplateId: wheatTemplate._id,
      name: "Autumn Winter Wheat Block A",
      code: "CYC-2026-W01",
      seasonLabel: "2026/27 Winter",
      startDate,
      expectedHarvestDate: new Date("2027-02-10"),
      cultivatedArea: { value: 25, unit: "hectares" },
      cultivatedAreaHectares: 25,
      expectedYield: { quantity: 180, unit: "tonnes" },
      managerMembershipId: params.managerMembershipId,
      managerUserId: params.managerUserId,
      status: "active",
    });

    const stageDocs = await CultivationStageModel.create(
      wheatTemplate.stages.map((st, idx) => ({
        organizationId: params.organizationId,
        cultivationCycleId: cycle._id,
        order: st.order,
        stageKey: st.stageKey,
        name: st.name,
        status: (idx < 2
          ? "completed"
          : idx === 2
            ? "in_progress"
            : "pending") as "completed" | "in_progress" | "pending",
        isRequired: st.isRequired,
        plannedStartDate: new Date(startDate.getTime() + st.offsetStartDay * 86400000),
        plannedEndDate: new Date(
          startDate.getTime() + (st.offsetStartDay + st.estimatedDurationDays) * 86400000
        ),
        actualStartDate: idx <= 2 ? startDate : null,
        actualEndDate: idx < 2 ? new Date() : null,
        checklistItems: st.checklistItems.map((label) => ({
          label,
          completed: idx < 2,
        })),
      }))
    );

    await CultivationActivityModel.create([
      {
        organizationId: params.organizationId,
        cultivationCycleId: cycle._id,
        stageId: stageDocs[1]._id,
        farmId: params.farmId,
        plotId: params.plotId,
        cropId: wheat._id,
        activityType: "planting",
        title: "Precision seed drilling - Apex Gold HRW-44",
        performedAt: new Date("2026-09-25"),
        performedByUserId: params.managerUserId,
        performedByName: params.actorName,
        details: { seedQuantityKg: 3000, spacingNotes: "18cm row spacing" },
      },
      {
        organizationId: params.organizationId,
        cultivationCycleId: cycle._id,
        stageId: stageDocs[2]._id,
        farmId: params.farmId,
        plotId: params.plotId,
        cropId: wheat._id,
        activityType: "growth_measurement",
        title: "Tillering density & chlorophyll check",
        performedAt: new Date("2026-10-28"),
        performedByUserId: params.managerUserId,
        performedByName: params.actorName,
        details: { averageHeightCm: 22, plantDensityPerSqm: 310, healthScore: 9 },
      },
    ]);

    await PlotModel.updateOne(
      { _id: params.plotId },
      { $set: { status: "cultivated" } }
    );
  }
}

async function seedFieldTasks(params: {
  organizationId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  plotId: mongoose.Types.ObjectId;
  managerMembershipId: mongoose.Types.ObjectId;
  managerUserId: mongoose.Types.ObjectId;
  managerName: string;
  workerMembershipId: mongoose.Types.ObjectId;
  workerUserId: mongoose.Types.ObjectId;
  workerName: string;
}) {
  const existingTask = await FieldTaskModel.findOne({
    organizationId: params.organizationId,
    code: "TSK-2026-001",
    deletedAt: null,
  });
  if (existingTask) return;

  const cycle = await CultivationCycleModel.findOne({
    organizationId: params.organizationId,
    deletedAt: null,
  }).lean();

  const stage = cycle
    ? await CultivationStageModel.findOne({
        organizationId: params.organizationId,
        cultivationCycleId: cycle._id,
        deletedAt: null,
      })
        .sort({ order: 1 })
        .lean()
    : null;

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  let syncedActivityId: mongoose.Types.ObjectId | null = null;
  if (cycle) {
    const syncedAct = await CultivationActivityModel.create({
      organizationId: params.organizationId,
      cultivationCycleId: cycle._id,
      stageId: stage?._id ?? null,
      farmId: params.farmId,
      plotId: params.plotId,
      cropId: cycle.cropId,
      activityType: "irrigation",
      title: "Autumn Drip Header Flushing & Test (Task TSK-2026-001 · Verified)",
      performedAt: new Date(now.getTime() - 4 * dayMs),
      performedByUserId: params.workerUserId,
      performedByName: params.workerName,
      details: {
        waterVolumeLiters: 18500,
        durationMinutes: 120,
        irrigationMethod: "Drip",
      },
      notes: "Pressure stabilized at 1.8 bar across all laterals.\nSupervisor Verification: Pressure logs and end-cap photos approved.",
      createdBy: params.workerUserId,
      updatedBy: params.managerUserId,
    });
    syncedActivityId = syncedAct._id;
  }

  const verifiedTask = await FieldTaskModel.create({
    organizationId: params.organizationId,
    title: "Autumn Drip Header Flushing & Calibration",
    code: "TSK-2026-001",
    description: "Flush sub-main headers, verify pressure gauges, and log water meter output.",
    category: "irrigation",
    priority: "high",
    status: "verified",
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle?._id ?? null,
    cultivationStageId: stage?._id ?? null,
    linkedCultivationActivityId: syncedActivityId,
    assigneeMembershipId: params.workerMembershipId,
    assigneeUserId: params.workerUserId,
    assigneeName: params.workerName,
    supervisorMembershipId: params.managerMembershipId,
    supervisorUserId: params.managerUserId,
    supervisorName: params.managerName,
    assignedAt: new Date(now.getTime() - 6 * dayMs),
    dueDate: new Date(now.getTime() - 3 * dayMs),
    startedAt: new Date(now.getTime() - 4 * dayMs),
    completedAt: new Date(now.getTime() - 4 * dayMs),
    verifiedAt: new Date(now.getTime() - 3 * dayMs),
    estimatedDurationHours: 3,
    actualDurationHours: 2.5,
    checklistItems: [
      { label: "Flush header screen filters", completed: true },
      { label: "Verify 1.8 bar end-line pressure", completed: true },
    ],
    completionRecord: {
      summary: "All 14 laterals flushed and calibrated to 1.8 bar.",
      workerNotes: "Replaced one cracked grommet on bay 4.",
      materialsUsed: "1x EPDM 16mm grommet",
      weatherNotes: "Clear, 19°C",
      activityDetails: {
        waterVolumeLiters: 18500,
        durationMinutes: 120,
        irrigationMethod: "Drip",
      },
      submittedAt: new Date(now.getTime() - 4 * dayMs),
      submittedByUserId: params.workerUserId,
    },
    verificationRecord: {
      decision: "approved",
      supervisorNotes: "Pressure readings confirmed across telemetry log.",
      reviewedByUserId: params.managerUserId,
      reviewedByName: params.managerName,
      reviewedAt: new Date(now.getTime() - 3 * dayMs),
    },
    createdBy: params.managerUserId,
    updatedBy: params.managerUserId,
  });

  const awaitingReviewTask = await FieldTaskModel.create({
    organizationId: params.organizationId,
    title: "Foliar Micronutrient Spray (Zinc & Boron)",
    code: "TSK-2026-002",
    description: "Apply chelated foliar micronutrient spray before late-tillering stage.",
    category: "fertilization",
    priority: "medium",
    status: "completed",
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle?._id ?? null,
    cultivationStageId: stage?._id ?? null,
    assigneeMembershipId: params.workerMembershipId,
    assigneeUserId: params.workerUserId,
    assigneeName: params.workerName,
    supervisorMembershipId: params.managerMembershipId,
    supervisorUserId: params.managerUserId,
    supervisorName: params.managerName,
    assignedAt: new Date(now.getTime() - 2 * dayMs),
    dueDate: new Date(now.getTime() + 1 * dayMs),
    startedAt: new Date(now.getTime() - 1 * dayMs),
    completedAt: now,
    estimatedDurationHours: 4,
    actualDurationHours: 3.5,
    checklistItems: [
      { label: "Verify calm wind < 10 km/h", completed: true },
      { label: "Calibrate boom nozzles", completed: true },
    ],
    completionRecord: {
      summary: "Applied Zinc+Boron foliar mix across full 25 ha wheat block.",
      workerNotes: "Completed early morning prior to thermal uplift.",
      materialsUsed: "45 kg Zn-B foliar blend",
      submittedAt: now,
      submittedByUserId: params.workerUserId,
    },
    createdBy: params.managerUserId,
    updatedBy: params.workerUserId,
  });

  await FieldTaskModel.create({
    organizationId: params.organizationId,
    title: "Weekly Aphid & Rust Canopy Scouting",
    code: "TSK-2026-003",
    description: "Inspect 20 random plants per quadrant for stripe rust pustules and aphids.",
    category: "scouting",
    priority: "urgent",
    status: "in_progress",
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle?._id ?? null,
    assigneeMembershipId: params.workerMembershipId,
    assigneeUserId: params.workerUserId,
    assigneeName: params.workerName,
    supervisorMembershipId: params.managerMembershipId,
    supervisorUserId: params.managerUserId,
    supervisorName: params.managerName,
    assignedAt: new Date(now.getTime() - 1 * dayMs),
    dueDate: new Date(now.getTime() + 2 * dayMs),
    startedAt: now,
    estimatedDurationHours: 2,
    checklistItems: [
      { label: "North quadrant leaf check", completed: true },
      { label: "South perimeter yellow sticky trap count", completed: false },
    ],
    createdBy: params.managerUserId,
    updatedBy: params.workerUserId,
  });

  await FieldTaskModel.create({
    organizationId: params.organizationId,
    title: "Perimeter Fencing & Gate Lock Inspection",
    code: "TSK-2026-004",
    description: "Inspect livestock exclusion fencing along eastern irrigation canal.",
    category: "maintenance",
    priority: "low",
    status: "pending",
    farmId: params.farmId,
    dueDate: new Date(now.getTime() + 5 * dayMs),
    estimatedDurationHours: 3,
    createdBy: params.managerUserId,
    updatedBy: params.managerUserId,
  });

  await TaskHistoryModel.create([
    {
      organizationId: params.organizationId,
      taskId: verifiedTask._id,
      eventType: "verified",
      fromStatus: "completed",
      toStatus: "verified",
      actorUserId: params.managerUserId,
      actorName: params.managerName,
      comment: "Verified and synced completion with cultivation activity record.",
      occurredAt: new Date(now.getTime() - 3 * dayMs),
    },
    {
      organizationId: params.organizationId,
      taskId: awaitingReviewTask._id,
      eventType: "submitted_for_verification",
      fromStatus: "in_progress",
      toStatus: "completed",
      actorUserId: params.workerUserId,
      actorName: params.workerName,
      comment: "Submitted foliar micronutrient application report for verification.",
      occurredAt: now,
    },
  ]);
}

async function seedInventoryAndPurchasing(params: {
  organizationId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  actorUserId: mongoose.Types.ObjectId;
  actorName: string;
}) {
  const existingWarehouses = await WarehouseModel.countDocuments({
    organizationId: params.organizationId,
    deletedAt: null,
  });
  if (existingWarehouses > 0) return;

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  const [mainWh, chemWh] = await WarehouseModel.create([
    {
      organizationId: params.organizationId,
      name: "Central Seed & Dry Store",
      code: "WH-MAIN",
      type: "main",
      status: "active",
      farmId: params.farmId,
      address: "Depot Bay 1, Fresno Estate",
      capacity: { value: 250, unit: "tonnes" },
      temperatureControlled: true,
      targetTempC: 14,
      managerName: params.actorName,
      contactPhone: "+1-559-555-0140",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Agro-Chemical Containment Bunker",
      code: "WH-CHEM",
      type: "chemical_bunker",
      status: "active",
      farmId: params.farmId,
      address: "Containment Pad B, Fresno Estate",
      capacity: { value: 45000, unit: "liters" },
      temperatureControlled: false,
      managerName: params.actorName,
      contactPhone: "+1-559-555-0144",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
  ]);

  const categories = await InventoryCategoryModel.create([
    {
      organizationId: params.organizationId,
      name: "Certified Cereal & Cover Seeds",
      code: "CAT-SEEDS",
      itemGroup: "seeds",
      defaultUnit: "kg",
      trackBatches: true,
      trackExpiry: true,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Granular & Soluble Fertilizers",
      code: "CAT-FERT",
      itemGroup: "fertilizers",
      defaultUnit: "kg",
      trackBatches: true,
      trackExpiry: false,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Crop Protection Fungicides & Pesticides",
      code: "CAT-PEST",
      itemGroup: "pesticides",
      defaultUnit: "liters",
      trackBatches: true,
      trackExpiry: true,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Adjuvants & Water Treatment Chemicals",
      code: "CAT-CHEM",
      itemGroup: "chemicals",
      defaultUnit: "liters",
      trackBatches: true,
      trackExpiry: true,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Field Tools & Irrigation Hardware",
      code: "CAT-TOOLS",
      itemGroup: "tools",
      defaultUnit: "units",
      trackBatches: false,
      trackExpiry: false,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Tractor & Harvester Spare Parts",
      code: "CAT-PARTS",
      itemGroup: "machinery_spare_parts",
      defaultUnit: "units",
      trackBatches: false,
      trackExpiry: false,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Bulk Crates & Export Sacks",
      code: "CAT-PACK",
      itemGroup: "packaging_materials",
      defaultUnit: "bags",
      trackBatches: false,
      trackExpiry: false,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      name: "Harvested Grain & Produce Lots",
      code: "CAT-HARV",
      itemGroup: "harvested_products",
      defaultUnit: "tonnes",
      trackBatches: true,
      trackExpiry: true,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
  ]);

  const [seedCat, fertCat, pestCat, , toolCat] = categories;

  const [supAgri, supChem] = await Promise.all([
    SupplierModel.create({
      organizationId: params.organizationId,
      name: "Pacific Valley Agri-Inputs Inc.",
      code: "SUP-PVAI",
      category: "seeds",
      status: "active",
      contactName: "Daniel Brooks",
      email: "orders@pacificvalleyagri.example",
      phone: "+1-559-555-0188",
      paymentTerms: "net_30",
      address: {
        line1: "410 Harbor Commerce Pkwy",
        city: "Stockton",
        state: "CA",
        postalCode: "95206",
        country: "USA",
      },
      outstandingBalance: 1850,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
    SupplierModel.create({
      organizationId: params.organizationId,
      name: "Sierra Crop Protection & Nutrients",
      code: "SUP-SCPN",
      category: "pesticides_chemicals",
      status: "active",
      contactName: "Elena Morales",
      email: "supply@sierracrop.example",
      phone: "+1-559-555-0192",
      paymentTerms: "net_60",
      address: {
        line1: "88 Industrial Blvd",
        city: "Visalia",
        state: "CA",
        postalCode: "93291",
        country: "USA",
      },
      outstandingBalance: 0,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
  ]);

  const [wheatSeedItem, ureaItem, fungicideItem, emitterToolItem] =
    await InventoryItemModel.create([
      {
        organizationId: params.organizationId,
        name: "Winter Wheat HRW-44 Certified Seed",
        sku: "WHT-SEED-HRW44",
        categoryId: seedCat._id,
        itemGroup: "seeds",
        unit: "kg",
        minimumStockLevel: 500,
        reorderQuantity: 1500,
        defaultWarehouseId: mainWh._id,
        preferredSupplierId: supAgri._id,
        standardUnitCost: 2.4,
        averageUnitCost: 2.4,
        currency: "USD",
        trackBatches: true,
        trackExpiry: true,
        manufacturer: "Pacific Seed Genetics",
        status: "active",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
      {
        organizationId: params.organizationId,
        name: "Granular Urea 46-0-0 Nitrogen Fertilizer",
        sku: "FERT-UREA-46",
        categoryId: fertCat._id,
        itemGroup: "fertilizers",
        unit: "kg",
        minimumStockLevel: 1200,
        reorderQuantity: 3000,
        defaultWarehouseId: mainWh._id,
        preferredSupplierId: supAgri._id,
        standardUnitCost: 0.75,
        averageUnitCost: 0.75,
        currency: "USD",
        trackBatches: true,
        trackExpiry: false,
        manufacturer: "Valley Nutrient Co.",
        activeIngredient: "46% Urea Nitrogen",
        status: "active",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
      {
        organizationId: params.organizationId,
        name: "Azoxystrobin 250 SC Broad-Spectrum Fungicide",
        sku: "PEST-AZOXY-250",
        categoryId: pestCat._id,
        itemGroup: "pesticides",
        unit: "liters",
        minimumStockLevel: 60,
        reorderQuantity: 120,
        defaultWarehouseId: chemWh._id,
        preferredSupplierId: supChem._id,
        standardUnitCost: 28.5,
        averageUnitCost: 28.5,
        currency: "USD",
        trackBatches: true,
        trackExpiry: true,
        manufacturer: "Sierra Crop Protection",
        activeIngredient: "Azoxystrobin 250 g/L",
        status: "active",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
      {
        organizationId: params.organizationId,
        name: "Inline Drip Emitter Assemblies (Low-Stock Alert Sample)",
        sku: "TOOL-DRIP-EM2",
        categoryId: toolCat._id,
        itemGroup: "tools",
        unit: "units",
        minimumStockLevel: 100,
        reorderQuantity: 300,
        defaultWarehouseId: mainWh._id,
        preferredSupplierId: supAgri._id,
        standardUnitCost: 1.5,
        averageUnitCost: 1.5,
        currency: "USD",
        trackBatches: false,
        trackExpiry: false,
        status: "active",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
    ]);

  const po1 = await PurchaseOrderModel.create({
    organizationId: params.organizationId,
    orderNumber: "PO-2026-1001",
    documentType: "purchase_order",
    status: "received",
    supplierId: supAgri._id,
    warehouseId: mainWh._id,
    requestedByUserId: params.actorUserId,
    requestedByName: params.actorName,
    approvedByUserId: params.actorUserId,
    approvedByName: params.actorName,
    approvedAt: new Date(now.getTime() - 10 * dayMs),
    orderDate: new Date(now.getTime() - 10 * dayMs),
    expectedDeliveryDate: new Date(now.getTime() - 5 * dayMs),
    subtotalAmount: 6300,
    taxAmount: 0,
    totalAmount: 6300,
    invoicedAmount: 6300,
    paidAmount: 4450,
    returnedAmount: 0,
    invoiceStatus: "partially_invoiced",
    supplierInvoices: [
      {
        invoiceNumber: "INV-PVAI-8821",
        invoiceDate: new Date(now.getTime() - 4 * dayMs),
        dueDate: new Date(now.getTime() + 26 * dayMs),
        amount: 6300,
        notes: "Initial seasonal seed and nitrogen allocation",
        recordedAt: new Date(now.getTime() - 4 * dayMs),
        recordedByName: params.actorName,
      },
    ],
    payments: [
      {
        paymentReference: "WIRE-2026-441",
        paymentDate: new Date(now.getTime() - 2 * dayMs),
        amount: 4450,
        method: "bank_transfer",
        notes: "Partial settlement tranche",
        recordedAt: new Date(now.getTime() - 2 * dayMs),
        recordedByName: params.actorName,
      },
    ],
    returns: [],
    notes: "Primary season seed and granular nitrogen intake",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  const [poItemSeed, poItemUrea] = await PurchaseOrderItemModel.create([
    {
      organizationId: params.organizationId,
      purchaseOrderId: po1._id,
      itemId: wheatSeedItem._id,
      skuSnapshot: wheatSeedItem.sku,
      itemNameSnapshot: wheatSeedItem.name,
      unitSnapshot: wheatSeedItem.unit,
      orderedQuantity: 2000,
      receivedQuantity: 2000,
      returnedQuantity: 0,
      unitPrice: 2.4,
      lineTotal: 4800,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      purchaseOrderId: po1._id,
      itemId: ureaItem._id,
      skuSnapshot: ureaItem.sku,
      itemNameSnapshot: ureaItem.name,
      unitSnapshot: ureaItem.unit,
      orderedQuantity: 2000,
      receivedQuantity: 2000,
      returnedQuantity: 0,
      unitPrice: 0.75,
      lineTotal: 1500,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
  ]);

  const grnId = new mongoose.Types.ObjectId();
  const txnSeedId = new mongoose.Types.ObjectId();
  const txnUreaId = new mongoose.Types.ObjectId();

  const [seedBatch, ureaBatch, pestBatch, toolBatch] =
    await InventoryBatchModel.create([
      {
        organizationId: params.organizationId,
        itemId: wheatSeedItem._id,
        warehouseId: mainWh._id,
        supplierId: supAgri._id,
        purchaseOrderId: po1._id,
        goodsReceiptId: grnId,
        batchNumber: "SEED-HRW-26A",
        receivedAt: new Date(now.getTime() - 5 * dayMs),
        expiryDate: new Date(now.getTime() + 180 * dayMs),
        unitCost: 2.4,
        quantityOnHand: 2000,
        status: "available",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
      {
        organizationId: params.organizationId,
        itemId: ureaItem._id,
        warehouseId: mainWh._id,
        supplierId: supAgri._id,
        purchaseOrderId: po1._id,
        goodsReceiptId: grnId,
        batchNumber: "UREA-26-04",
        receivedAt: new Date(now.getTime() - 5 * dayMs),
        unitCost: 0.75,
        quantityOnHand: 2000,
        status: "available",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
      {
        organizationId: params.organizationId,
        itemId: fungicideItem._id,
        warehouseId: chemWh._id,
        supplierId: supChem._id,
        batchNumber: "AZOXY-EXP-22D",
        receivedAt: new Date(now.getTime() - 30 * dayMs),
        expiryDate: new Date(now.getTime() + 22 * dayMs),
        unitCost: 28.5,
        quantityOnHand: 85,
        status: "available",
        notes: "Batch approaching 30-day shelf-life threshold",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
      {
        organizationId: params.organizationId,
        itemId: emitterToolItem._id,
        warehouseId: mainWh._id,
        batchNumber: "STD-WH-MAIN",
        receivedAt: new Date(now.getTime() - 20 * dayMs),
        unitCost: 1.5,
        quantityOnHand: 35,
        status: "available",
        notes: "Intentionally below minimum stock level (100) for Low-Stock alert",
        createdBy: params.actorUserId,
        updatedBy: params.actorUserId,
      },
    ]);

  await InventoryTransactionModel.create([
    {
      _id: txnSeedId,
      organizationId: params.organizationId,
      transactionCode: "GRN-SEED-1001",
      transactionType: "goods_receipt",
      itemId: wheatSeedItem._id,
      warehouseId: mainWh._id,
      batchId: seedBatch._id,
      quantityDelta: 2000,
      quantityAbs: 2000,
      balanceBefore: 0,
      balanceAfter: 2000,
      unitCost: 2.4,
      totalValue: 4800,
      referenceType: "goods_receipt",
      referenceId: grnId,
      referenceCode: "GRN-2026-1001",
      reason: "Goods receipt against PO PO-2026-1001",
      performedByUserId: params.actorUserId,
      performedByName: params.actorName,
      performedAt: new Date(now.getTime() - 5 * dayMs),
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      _id: txnUreaId,
      organizationId: params.organizationId,
      transactionCode: "GRN-UREA-1001",
      transactionType: "goods_receipt",
      itemId: ureaItem._id,
      warehouseId: mainWh._id,
      batchId: ureaBatch._id,
      quantityDelta: 2000,
      quantityAbs: 2000,
      balanceBefore: 0,
      balanceAfter: 2000,
      unitCost: 0.75,
      totalValue: 1500,
      referenceType: "goods_receipt",
      referenceId: grnId,
      referenceCode: "GRN-2026-1001",
      reason: "Goods receipt against PO PO-2026-1001",
      performedByUserId: params.actorUserId,
      performedByName: params.actorName,
      performedAt: new Date(now.getTime() - 5 * dayMs),
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      transactionCode: "OPN-AZOXY-01",
      transactionType: "stock_in",
      itemId: fungicideItem._id,
      warehouseId: chemWh._id,
      batchId: pestBatch._id,
      quantityDelta: 85,
      quantityAbs: 85,
      balanceBefore: 0,
      balanceAfter: 85,
      unitCost: 28.5,
      totalValue: 2422.5,
      referenceType: "manual",
      referenceCode: "OPENING-CHEM",
      reason: "Opening bunker stock intake",
      performedByUserId: params.actorUserId,
      performedByName: params.actorName,
      performedAt: new Date(now.getTime() - 30 * dayMs),
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      transactionCode: "OPN-EMIT-01",
      transactionType: "stock_in",
      itemId: emitterToolItem._id,
      warehouseId: mainWh._id,
      batchId: toolBatch._id,
      quantityDelta: 35,
      quantityAbs: 35,
      balanceBefore: 0,
      balanceAfter: 35,
      unitCost: 1.5,
      totalValue: 52.5,
      referenceType: "manual",
      referenceCode: "OPENING-TOOLS",
      reason: "Opening drip spare stock",
      performedByUserId: params.actorUserId,
      performedByName: params.actorName,
      performedAt: new Date(now.getTime() - 20 * dayMs),
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
  ]);

  await GoodsReceiptModel.create({
    _id: grnId,
    organizationId: params.organizationId,
    receiptNumber: "GRN-2026-1001",
    purchaseOrderId: po1._id,
    supplierId: supAgri._id,
    warehouseId: mainWh._id,
    receivedDate: new Date(now.getTime() - 5 * dayMs),
    receivedByUserId: params.actorUserId,
    receivedByName: params.actorName,
    deliveryNoteNumber: "DN-PVAI-4490",
    status: "posted",
    items: [
      {
        purchaseOrderItemId: poItemSeed._id,
        itemId: wheatSeedItem._id,
        itemNameSnapshot: wheatSeedItem.name,
        quantityReceived: 2000,
        batchNumber: "SEED-HRW-26A",
        expiryDate: new Date(now.getTime() + 180 * dayMs),
        unitCost: 2.4,
        inventoryBatchId: seedBatch._id,
        inventoryTransactionId: txnSeedId,
      },
      {
        purchaseOrderItemId: poItemUrea._id,
        itemId: ureaItem._id,
        itemNameSnapshot: ureaItem.name,
        quantityReceived: 2000,
        batchNumber: "UREA-26-04",
        expiryDate: null,
        unitCost: 0.75,
        inventoryBatchId: ureaBatch._id,
        inventoryTransactionId: txnUreaId,
      },
    ],
    totalReceivedValue: 6300,
    notes: "Full receipt inspected and stored in WH-MAIN",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  // Open ordered PO awaiting delivery
  const openPo = await PurchaseOrderModel.create({
    organizationId: params.organizationId,
    orderNumber: "PO-2026-1002",
    documentType: "purchase_order",
    status: "ordered",
    supplierId: supChem._id,
    warehouseId: chemWh._id,
    requestedByUserId: params.actorUserId,
    requestedByName: params.actorName,
    approvedByUserId: params.actorUserId,
    approvedByName: params.actorName,
    approvedAt: now,
    orderDate: now,
    expectedDeliveryDate: new Date(now.getTime() + 7 * dayMs),
    subtotalAmount: 2280,
    taxAmount: 0,
    totalAmount: 2280,
    invoicedAmount: 0,
    paidAmount: 0,
    returnedAmount: 0,
    invoiceStatus: "not_invoiced",
    supplierInvoices: [],
    payments: [],
    returns: [],
    notes: "Replenishment order for Azoxystrobin fungicide",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await PurchaseOrderItemModel.create({
    organizationId: params.organizationId,
    purchaseOrderId: openPo._id,
    itemId: fungicideItem._id,
    skuSnapshot: fungicideItem.sku,
    itemNameSnapshot: fungicideItem.name,
    unitSnapshot: fungicideItem.unit,
    orderedQuantity: 80,
    receivedQuantity: 0,
    returnedQuantity: 0,
    unitPrice: 28.5,
    lineTotal: 2280,
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });
}

async function seedWorkforceAndMachinery(params: {
  organizationId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  plotId: mongoose.Types.ObjectId;
  actorUserId: mongoose.Types.ObjectId;
  actorName: string;
}) {
  const existingEmp = await EmployeeModel.countDocuments({
    organizationId: params.organizationId,
    deletedAt: null,
  });
  if (existingEmp > 0) return;

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const todayKey = now.toISOString().slice(0, 10);
  const cycle = await CultivationCycleModel.findOne({
    organizationId: params.organizationId,
    deletedAt: null,
  }).lean();

  const [empDaily, empOperator, empMonthly] = await Promise.all([
    EmployeeModel.create({
      organizationId: params.organizationId,
      employeeCode: "EMP-101",
      fullName: "Mateo Silva",
      phone: "+1-559-555-0211",
      category: "daily_wage",
      department: "field_operations",
      designation: "Field Irrigation & Crop Hand",
      assignedFarmId: params.farmId,
      employmentType: "seasonal",
      hireDate: new Date("2026-03-01"),
      wageConfig: {
        payBasis: "daily",
        baseRate: 135,
        overtimeHourlyRate: 24,
        currency: "USD",
        standardHoursPerDay: 8,
      },
      status: "active",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
    EmployeeModel.create({
      organizationId: params.organizationId,
      employeeCode: "EMP-102",
      fullName: "Hannah Mercer",
      email: "hannah.mercer@greenvalley.dev",
      phone: "+1-559-555-0214",
      category: "operator",
      department: "machinery_fleet",
      designation: "Lead Tractor & Sprayer Operator",
      assignedFarmId: params.farmId,
      employmentType: "full_time",
      hireDate: new Date("2024-02-15"),
      wageConfig: {
        payBasis: "hourly",
        baseRate: 28,
        overtimeHourlyRate: 42,
        currency: "USD",
        standardHoursPerDay: 8,
      },
      status: "active",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
    EmployeeModel.create({
      organizationId: params.organizationId,
      employeeCode: "EMP-103",
      fullName: "Dr. Liam Chen",
      email: "liam.chen@greenvalley.dev",
      category: "supervisor",
      department: "agronomy",
      designation: "Senior Agronomist",
      assignedFarmId: params.farmId,
      employmentType: "full_time",
      hireDate: new Date("2023-06-10"),
      wageConfig: {
        payBasis: "monthly",
        baseRate: 5400,
        overtimeHourlyRate: 0,
        currency: "USD",
        standardHoursPerDay: 8,
      },
      status: "active",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
  ]);

  await AttendanceModel.create([
    {
      organizationId: params.organizationId,
      employeeId: empDaily._id,
      dateKey: todayKey,
      attendanceDate: new Date(`${todayKey}T00:00:00.000Z`),
      farmId: params.farmId,
      plotId: params.plotId,
      cultivationCycleId: cycle?._id ?? null,
      status: "present",
      checkInAt: new Date(`${todayKey}T07:00:00.000Z`),
      checkOutAt: new Date(`${todayKey}T16:30:00.000Z`),
      regularHours: 8,
      overtimeHours: 1.5,
      totalHours: 9.5,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      employeeId: empOperator._id,
      dateKey: todayKey,
      attendanceDate: new Date(`${todayKey}T00:00:00.000Z`),
      farmId: params.farmId,
      status: "present",
      checkInAt: new Date(`${todayKey}T07:30:00.000Z`),
      regularHours: 8,
      overtimeHours: 0,
      totalHours: 8,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
  ]);

  await LeaveModel.create({
    organizationId: params.organizationId,
    employeeId: empMonthly._id,
    leaveType: "annual",
    startDate: new Date(now.getTime() + 10 * dayMs),
    endDate: new Date(now.getTime() + 12 * dayMs),
    totalDays: 3,
    isPaid: true,
    reason: "Regional agronomy conference & family travel",
    status: "pending",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await WageRecordModel.create([
    {
      organizationId: params.organizationId,
      wageCode: "WAG-2026-001",
      employeeId: empDaily._id,
      payBasis: "daily",
      periodStart: new Date(now.getTime() - 7 * dayMs),
      periodEnd: now,
      farmId: params.farmId,
      plotId: params.plotId,
      cultivationCycleId: cycle?._id ?? null,
      daysWorked: 5,
      regularHours: 40,
      overtimeHours: 3,
      baseRate: 135,
      regularPay: 675,
      overtimePay: 72,
      bonusAmount: 0,
      deductionAmount: 0,
      totalGrossPay: 747,
      currency: "USD",
      workCompletedSummary: "Drip fertigation manifold setup & weeding",
      status: "paid",
      approvedByUserId: params.actorUserId,
      approvedByName: params.actorName,
      approvedAt: new Date(now.getTime() - 1 * dayMs),
      paidAt: now,
      paymentMethod: "bank_transfer",
      paymentReference: "PAY-WAG-001",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
    {
      organizationId: params.organizationId,
      wageCode: "WAG-2026-002",
      employeeId: empOperator._id,
      payBasis: "hourly",
      periodStart: new Date(now.getTime() - 7 * dayMs),
      periodEnd: now,
      farmId: params.farmId,
      cultivationCycleId: cycle?._id ?? null,
      daysWorked: 5,
      regularHours: 36,
      overtimeHours: 4,
      baseRate: 28,
      regularPay: 1008,
      overtimePay: 168,
      bonusAmount: 0,
      deductionAmount: 0,
      totalGrossPay: 1176,
      currency: "USD",
      workCompletedSummary: "Tractor seedbed harrowing & boom spraying",
      status: "approved",
      approvedByUserId: params.actorUserId,
      approvedByName: params.actorName,
      approvedAt: now,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    },
  ]);

  const [tractor, sprayer] = await Promise.all([
    EquipmentModel.create({
      organizationId: params.organizationId,
      equipmentCode: "EQ-TRC-01",
      name: "John Deere 6155M Row-Crop Tractor",
      category: "tractor",
      make: "John Deere",
      modelName: "6155M",
      year: 2023,
      registrationNumber: "AG-CA-6155",
      fuelType: "diesel",
      assignedFarmId: params.farmId,
      status: "available",
      currentMeterHours: 1240,
      nextServiceDueHours: 1250,
      nextServiceDueDate: new Date(now.getTime() + 7 * dayMs),
      purchaseCost: 118000,
      currency: "USD",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
    EquipmentModel.create({
      organizationId: params.organizationId,
      equipmentCode: "EQ-SPR-01",
      name: "Hardi Navigator 3000 Boom Sprayer",
      category: "sprayer",
      make: "Hardi",
      modelName: "Navigator 3000",
      year: 2024,
      fuelType: "manual",
      assignedFarmId: params.farmId,
      status: "available",
      currentMeterHours: 410,
      nextServiceDueHours: 600,
      purchaseCost: 34500,
      currency: "USD",
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
  ]);

  await EquipmentAllocationModel.create({
    organizationId: params.organizationId,
    allocationCode: "ALC-2026-001",
    equipmentId: tractor._id,
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle?._id ?? null,
    operatorEmployeeId: empOperator._id,
    operatorName: empOperator.fullName,
    taskDescription: "Primary chisel ploughing & seedbed leveling",
    allocatedFrom: new Date(now.getTime() - 4 * dayMs),
    returnedAt: new Date(now.getTime() - 3 * dayMs),
    startMeterHours: 1228,
    endMeterHours: 1240,
    operatingHoursLogged: 12,
    status: "completed",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await MaintenanceRecordModel.create({
    organizationId: params.organizationId,
    recordNumber: "MNT-2026-001",
    equipmentId: sprayer._id,
    maintenanceType: "preventive",
    status: "completed",
    scheduledDate: new Date(now.getTime() - 6 * dayMs),
    completedDate: new Date(now.getTime() - 6 * dayMs),
    meterHoursAtService: 400,
    nextServiceDueHours: 600,
    performedBy: "Valley Fleet Workshop",
    laborCost: 140,
    partsCost: 85,
    totalCost: 225,
    currency: "USD",
    partsUsed: [
      {
        partName: "TeeJet Brass Nozzle Kit (Set of 12)",
        quantity: 1,
        unitCost: 85,
        totalCost: 85,
      },
    ],
    issueDescription: "Pre-season nozzle calibration & pressure diaphragm check",
    workPerformed: "Replaced worn brass tips and verified 3.0 bar boom pressure.",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await FuelRecordModel.create({
    organizationId: params.organizationId,
    fuelCode: "FUEL-2026-001",
    equipmentId: tractor._id,
    farmId: params.farmId,
    cultivationCycleId: cycle?._id ?? null,
    operatorEmployeeId: empOperator._id,
    fueledAt: new Date(now.getTime() - 3 * dayMs),
    quantityLiters: 140,
    unitCost: 1.48,
    totalCost: 207.2,
    currency: "USD",
    meterHoursAtFill: 1240,
    previousMeterHours: 1228,
    hoursSinceLastFill: 12,
    fuelEfficiencyLitersPerHour: 11.67,
    supplierOrStation: "Estate Skid Tank #1",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });
}

async function seedHarvestAndPostHarvest(params: {
  organizationId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  plotId: mongoose.Types.ObjectId;
  actorUserId: mongoose.Types.ObjectId;
  actorName: string;
}) {
  const existingGrades = await ProductGradeModel.countDocuments({
    organizationId: params.organizationId,
    deletedAt: null,
  });
  if (existingGrades > 0) return;

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const cycle = await CultivationCycleModel.findOne({
    organizationId: params.organizationId,
    deletedAt: null,
  }).lean();
  const mainWh = await WarehouseModel.findOne({
    organizationId: params.organizationId,
    code: "WH-MAIN",
    deletedAt: null,
  }).lean();
  if (!cycle || !mainWh) return;

  const [gradeA, gradeB] = await Promise.all([
    ProductGradeModel.create({
      organizationId: params.organizationId,
      name: "Grade A — Export Premium",
      code: "GRD-A",
      cropId: cycle.cropId,
      rankOrder: 1,
      maxMoisturePercent: 13.5,
      maxDefectPercent: 1.5,
      priceMultiplier: 1.2,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
    ProductGradeModel.create({
      organizationId: params.organizationId,
      name: "Grade B — Commercial Standard",
      code: "GRD-B",
      cropId: cycle.cropId,
      rankOrder: 2,
      maxMoisturePercent: 15.0,
      maxDefectPercent: 4.0,
      priceMultiplier: 1.0,
      isActive: true,
      createdBy: params.actorUserId,
      updatedBy: params.actorUserId,
    }),
  ]);

  const loc = await StorageLocationModel.create({
    organizationId: params.organizationId,
    warehouseId: mainWh._id,
    name: "Grain Silo Bay A1",
    code: "SILO-A1",
    locationType: "silo_cell",
    status: "active",
    capacityKg: 50000,
    currentOccupancyKg: 4820,
    targetTempC: 14,
    targetHumidityPercent: 55,
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  const plan = await HarvestPlanModel.create({
    organizationId: params.organizationId,
    planCode: "HP-2026-001",
    title: "North Block Winter Wheat Harvest",
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle._id,
    cropId: cycle.cropId,
    scheduledStartDate: new Date(now.getTime() - 2 * dayMs),
    scheduledEndDate: new Date(now.getTime() + 2 * dayMs),
    expectedYieldKg: 5200,
    estimatedLabourCost: 750,
    estimatedCrewSize: 6,
    targetWarehouseId: mainWh._id,
    status: "completed",
    supervisorName: params.actorName,
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  const recordId = new mongoose.Types.ObjectId();
  const batchId = new mongoose.Types.ObjectId();

  await HarvestBatchModel.create({
    _id: batchId,
    organizationId: params.organizationId,
    batchCode: "HB-2026-WHT01",
    harvestRecordId: recordId,
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle._id,
    cropId: cycle.cropId,
    harvestDate: new Date(now.getTime() - 1 * dayMs),
    gradeId: gradeA._id,
    initialQuantityKg: 4880,
    currentQuantityKg: 4820,
    wastageQuantityKg: 60,
    packagingType: "jute_sacks",
    packagedUnits: 96,
    unitWeightKg: 50,
    warehouseId: mainWh._id,
    storageLocationId: loc._id,
    unitCostEstimate: 0.45,
    receivedAt: now,
    status: "in_storage",
    notes: `Traceable to ${gradeB.code} overflow checked`,
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await HarvestRecordModel.create({
    _id: recordId,
    organizationId: params.organizationId,
    recordCode: "HRV-2026-001",
    harvestPlanId: plan._id,
    farmId: params.farmId,
    plotId: params.plotId,
    cultivationCycleId: cycle._id,
    cropId: cycle.cropId,
    harvestDate: new Date(now.getTime() - 1 * dayMs),
    expectedYieldKg: 5200,
    actualYieldKg: 5000,
    lossQuantityKg: 120,
    netYieldKg: 4880,
    qualityRating: "excellent",
    gradeId: gradeA._id,
    moisturePercent: 12.8,
    labourCost: 720,
    currency: "USD",
    harvestedByName: params.actorName,
    batchId,
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await QualityInspectionModel.create({
    organizationId: params.organizationId,
    inspectionCode: "QI-2026-001",
    harvestBatchId: batchId,
    warehouseId: mainWh._id,
    gradeId: gradeA._id,
    inspectedAt: now,
    inspectorName: params.actorName,
    moisturePercent: 12.8,
    foreignMatterPercent: 0.4,
    defectPercent: 0.9,
    temperatureC: 15,
    outcome: "passed",
    observations: "Clean grain lot meeting export moisture specification.",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });

  await WastageRecordModel.create({
    organizationId: params.organizationId,
    wastageCode: "WST-2026-001",
    harvestBatchId: batchId,
    warehouseId: mainWh._id,
    storageLocationId: loc._id,
    recordedAt: now,
    cause: "shrinkage",
    quantityKg: 60,
    estimatedLossValue: 27,
    currency: "USD",
    recordedByName: params.actorName,
    disposalMethod: "Moisture loss during intake drying",
    createdBy: params.actorUserId,
    updatedBy: params.actorUserId,
  });
}

async function main() {
  loadEnvLocalIfPresent();

  if (!process.env.MONGODB_URI) {
    console.error(
      "MONGODB_URI is not set in .env.local. Configure your MongoDB Atlas URI before running npm run seed."
    );
    process.exit(1);
  }

  const defaultDevPassword = "AgriSeed!2026";

  const owner = await ensureUser({
    name: "Elena Rostova",
    email: "owner@greenvalley.dev",
    password: defaultDevPassword,
    jobTitle: "Managing Director",
  });

  const farmManager = await ensureUser({
    name: "Marcus Vance",
    email: "manager@greenvalley.dev",
    password: defaultDevPassword,
    jobTitle: "Operations & Farm Manager",
  });

  const accountant = await ensureUser({
    name: "Priya Nair",
    email: "finance@greenvalley.dev",
    password: defaultDevPassword,
    jobTitle: "Lead Agricultural Accountant",
  });

  const fieldWorker = await ensureUser({
    name: "Carlos Mendez",
    email: "worker@greenvalley.dev",
    password: defaultDevPassword,
    jobTitle: "Senior Field Technician",
  });

  const org1 = await ensureOrg(String(owner._id), "green-valley-estates", {
    name: "Green Valley Estates",
    slug: "green-valley-estates",
    legalName: "Green Valley Agricultural Holdings LLC",
    businessType: "commercial_farm",
    registrationNumber: "AGR-2026-001",
    taxId: "US-94-3328104",
    description:
      "Multi-crop commercial estates focused on grain, horticulture, and cold-chain storage.",
    contact: {
      email: "operations@greenvalley.dev",
      phone: "+1-555-0148",
      website: "https://greenvalley.example.com",
    },
    address: {
      line1: "480 Orchard Ridge Road",
      city: "Fresno",
      state: "CA",
      postalCode: "93711",
      country: "United States",
    },
    logo: {},
    preferences: {
      currency: "USD",
      timezone: "America/Los_Angeles",
      areaUnit: "acres",
      weightUnit: "tonnes",
      fiscalYearStartMonth: 1,
      dateFormat: "YYYY-MM-DD",
      allowNegativeInventory: false,
    },
  });

  const org2 = await ensureOrg(String(farmManager._id), "sunrise-agro-coop", {
    name: "Sunrise Agro Cooperative",
    slug: "sunrise-agro-coop",
    legalName: "Sunrise Growers Cooperative Ltd.",
    businessType: "cooperative",
    registrationNumber: "COOP-2026-044",
    description:
      "Regional grower cooperative pooling inputs, harvest storage, and wholesale distribution.",
    contact: {
      email: "hello@sunrisecoop.dev",
      phone: "+1-555-0192",
    },
    address: {
      line1: "120 Harvest Way",
      city: "Des Moines",
      state: "IA",
      postalCode: "50309",
      country: "United States",
    },
    logo: {},
    preferences: {
      currency: "USD",
      timezone: "America/Chicago",
      areaUnit: "hectares",
      weightUnit: "kg",
      fiscalYearStartMonth: 4,
      dateFormat: "YYYY-MM-DD",
      allowNegativeInventory: false,
    },
  });

  const fmOrg1Membership = await ensureMembership(
    org1._id,
    farmManager._id,
    "farm-manager"
  );
  await ensureMembership(org1._id, accountant._id, "accountant");
  const fwOrg1Membership = await ensureMembership(
    org1._id,
    fieldWorker._id,
    "field-worker"
  );
  const ownerOrg2Membership = await ensureMembership(
    org2._id,
    owner._id,
    "admin"
  );

  const org1Assets = await seedFarmAssets({
    organizationId: org1._id,
    managerMembershipId: fmOrg1Membership._id,
    managerUserId: farmManager._id,
    createdBy: owner._id,
    code: "GVE-NORTH",
    name: "North Valley Estate",
    city: "Fresno",
    state: "CA",
    totalHectares: 150,
  });

  await seedCropsAndCultivation({
    organizationId: org1._id,
    farmId: org1Assets.farm._id,
    plotId: org1Assets.plot._id,
    managerMembershipId: fmOrg1Membership._id,
    managerUserId: farmManager._id,
    actorName: farmManager.name,
  });

  await seedFieldTasks({
    organizationId: org1._id,
    farmId: org1Assets.farm._id,
    plotId: org1Assets.plot._id,
    managerMembershipId: fmOrg1Membership._id,
    managerUserId: farmManager._id,
    managerName: farmManager.name,
    workerMembershipId: fwOrg1Membership._id,
    workerUserId: fieldWorker._id,
    workerName: fieldWorker.name,
  });

  await seedInventoryAndPurchasing({
    organizationId: org1._id,
    farmId: org1Assets.farm._id,
    actorUserId: farmManager._id,
    actorName: farmManager.name,
  });

  await seedWorkforceAndMachinery({
    organizationId: org1._id,
    farmId: org1Assets.farm._id,
    plotId: org1Assets.plot._id,
    actorUserId: farmManager._id,
    actorName: farmManager.name,
  });

  await seedHarvestAndPostHarvest({
    organizationId: org1._id,
    farmId: org1Assets.farm._id,
    plotId: org1Assets.plot._id,
    actorUserId: farmManager._id,
    actorName: farmManager.name,
  });

  const org2Assets = await seedFarmAssets({
    organizationId: org2._id,
    managerMembershipId: ownerOrg2Membership._id,
    managerUserId: owner._id,
    createdBy: farmManager._id,
    code: "SAC-EAST",
    name: "Sunrise Prairie Block",
    city: "Des Moines",
    state: "IA",
    totalHectares: 220,
  });

  await seedCropsAndCultivation({
    organizationId: org2._id,
    farmId: org2Assets.farm._id,
    plotId: org2Assets.plot._id,
    managerMembershipId: ownerOrg2Membership._id,
    managerUserId: owner._id,
    actorName: owner.name,
  });

  await UserModel.updateOne(
    { _id: owner._id },
    { $set: { activeOrganizationId: org1._id } }
  );
  await UserModel.updateOne(
    { _id: farmManager._id },
    { $set: { activeOrganizationId: org1._id } }
  );
  await UserModel.updateOne(
    { _id: accountant._id },
    { $set: { activeOrganizationId: org1._id } }
  );
  await UserModel.updateOne(
    { _id: fieldWorker._id },
    { $set: { activeOrganizationId: org1._id } }
  );

  console.info("Seed completed successfully (Phases 1–7):");
  console.info("  Organizations: Green Valley Estates, Sunrise Agro Cooperative");
  console.info(
    "  Farms, Plots, Crops, Cycles, Tasks, Inventory/POs, Workforce/Machinery, and Harvest/Post-Harvest seeded."
  );
  console.info("  Demo Users (password: AgriSeed!2026):");
  console.info("    - owner@greenvalley.dev");
  console.info("    - manager@greenvalley.dev");
  console.info("    - finance@greenvalley.dev");
  console.info("    - worker@greenvalley.dev");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
  });
