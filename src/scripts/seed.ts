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
import { hashPassword } from "../modules/auth/utils/crypto";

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

async function main() {
  loadEnvLocalIfPresent();

  if (!process.env.MONGODB_URI) {
    console.error(
      "MONGODB_URI is not set in .env.local. Configure your MongoDB Atlas URI before running npm run seed."
    );
    process.exit(1);
  }

  const defaultDevPassword = "AgriSeed!2026";
  // Ensure password meets hash format if creating directly
  await hashPassword(defaultDevPassword);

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
    description: "Multi-crop commercial estates focused on grain, horticulture, and cold-chain storage.",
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
    description: "Regional grower cooperative pooling inputs, harvest storage, and wholesale distribution.",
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

  await ensureMembership(org1._id, farmManager._id, "farm-manager");
  await ensureMembership(org1._id, accountant._id, "accountant");
  // Give owner a second membership in org2 to demonstrate multi-org switching
  await ensureMembership(org2._id, owner._id, "admin");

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

  console.info("Seed completed successfully:");
  console.info("  Organizations: Green Valley Estates, Sunrise Agro Cooperative");
  console.info("  Demo Users (password: AgriSeed!2026):");
  console.info("    - owner@greenvalley.dev (Owner in Org 1, Admin in Org 2)");
  console.info("    - manager@greenvalley.dev (Farm Manager in Org 1, Owner in Org 2)");
  console.info("    - finance@greenvalley.dev (Accountant in Org 1)");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
  });
