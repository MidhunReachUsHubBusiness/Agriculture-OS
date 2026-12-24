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
    },
  });

  const fmOrg1Membership = await ensureMembership(
    org1._id,
    farmManager._id,
    "farm-manager"
  );
  await ensureMembership(org1._id, accountant._id, "accountant");
  const ownerOrg2Membership = await ensureMembership(
    org2._id,
    owner._id,
    "admin"
  );

  await seedFarmAssets({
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

  await seedFarmAssets({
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

  console.info("Seed completed successfully (Phases 1 & 2):");
  console.info("  Organizations: Green Valley Estates, Sunrise Agro Cooperative");
  console.info("  Farms, Plots, Soil Records, Water Sources & Land Documents seeded.");
  console.info("  Demo Users (password: AgriSeed!2026):");
  console.info("    - owner@greenvalley.dev");
  console.info("    - manager@greenvalley.dev");
  console.info("    - finance@greenvalley.dev");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
  });
