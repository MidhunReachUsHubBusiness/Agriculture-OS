import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));
import { INITIAL_ROLE_MAP, PERMISSIONS } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import { validateLandAssetFile } from "@/lib/storage/upload.service";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/lib/utils/errors";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { LandDocumentModel } from "@/modules/farms/models/land-document.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { SoilRecordModel } from "@/modules/farms/models/soil-record.model";
import { WaterSourceModel } from "@/modules/farms/models/water-source.model";
import {
  farmPayloadSchema,
  plotPayloadSchema,
  soilRecordPayloadSchema,
} from "@/modules/farms/schemas/farm.schema";
import {
  createFarm,
  deleteFarm,
  getFarmById,
  updateFarm,
} from "@/modules/farms/services/farm.service";
import { resolveTenantManager } from "@/modules/farms/services/farm-guards";
import {
  createPlot,
  deletePlot,
} from "@/modules/farms/services/plot.service";
import { createSoilRecord } from "@/modules/farms/services/soil-record.service";
import { fromHectares, toHectares } from "@/modules/farms/utils/area";

describe("Phase 2 - Area Conversion & Validation Schemas", () => {
  it("converts accurately between acres and hectares", () => {
    const ha = toHectares(100, "acres");
    expect(ha).toBeCloseTo(40.468564, 4);
    expect(fromHectares(ha, "acres")).toBeCloseTo(100, 1);
    expect(toHectares(25, "hectares")).toBe(25);
  });

  it("validates farm, plot, and soil schemas including GPS & pH bounds", () => {
    const farm = farmPayloadSchema.parse({
      name: "North Estate",
      code: "ne-01",
      totalArea: { value: 120, unit: "acres" },
    });
    expect(farm.code).toBe("NE-01");

    expect(
      farmPayloadSchema.safeParse({
        name: "Bad GPS Farm",
        code: "BG-1",
        totalArea: { value: 10, unit: "hectares" },
        location: { coordinates: { latitude: 120, longitude: 0 } },
      }).success
    ).toBe(false);

    expect(
      plotPayloadSchema.safeParse({
        farmId: new Types.ObjectId().toString(),
        name: "Zero Plot",
        code: "ZP-1",
        area: { value: 0, unit: "hectares" },
      }).success
    ).toBe(false);

    expect(
      soilRecordPayloadSchema.safeParse({
        farmId: new Types.ObjectId().toString(),
        testedAt: "2026-06-01",
        phLevel: 15.5,
        fertility: { fertilityRating: "optimal" },
      }).success
    ).toBe(false);
  });
});

describe("Phase 2 - Land Asset & PDF Magic-Byte Upload Validation", () => {
  it("accepts PDF and rejects disguised script files", () => {
    const pdfBytes = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj", "ascii");
    const validated = validateLandAssetFile(pdfBytes, "application/pdf");
    expect(validated.extension).toBe("pdf");

    const fakePdf = Buffer.from("<html><script>alert(1)</script></html>", "utf8");
    expect(() =>
      validateLandAssetFile(fakePdf, "application/pdf")
    ).toThrow(ValidationError);
  });
});

describe("Phase 2 - Farm & Plot Business Rules, Safeguards & Tenant Isolation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const orgAId = new Types.ObjectId().toString();
  const orgBId = new Types.ObjectId().toString();
  const userAId = new Types.ObjectId().toString();
  const roleAId = new Types.ObjectId().toString();

  const fullFarmContext: TenantContext = {
    userId: userAId,
    organizationId: orgAId,
    roleId: roleAId,
    roleName: "Farm Manager",
    permissions: [...PERMISSIONS],
  };

  const readOnlyWorkerContext: TenantContext = {
    userId: userAId,
    organizationId: orgAId,
    roleId: roleAId,
    roleName: "Field Worker",
    permissions: INITIAL_ROLE_MAP["field-worker"].permissions,
  };

  it("enforces granular farm permissions (read-only role cannot mutate)", async () => {
    await expect(
      createFarm(readOnlyWorkerContext, {
        name: "Unauthorized Farm",
        code: "UF-1",
        farmType: "crop",
        status: "active",
        totalArea: { value: 20, unit: "hectares" },
        location: { coordinates: {} },
        ownership: { type: "owned", currency: "USD" },
        coverImage: {},
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteFarm(readOnlyWorkerContext, new Types.ObjectId().toString())
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks cross-organization access on farms, managers, and soil tests", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const orgBFarm = {
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgBId),
      name: "Org B Farm",
      code: "OBF-1",
      totalAreaHectares: 100,
    };

    vi.spyOn(FarmModel, "findOne").mockResolvedValue(orgBFarm as never);

    await expect(
      getFarmById(fullFarmContext, String(orgBFarm._id))
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteFarm(fullFarmContext, String(orgBFarm._id))
    ).rejects.toThrow(ForbiddenError);

    // Assigning manager from Org B to Org A farm must fail
    vi.spyOn(MembershipModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: new Types.ObjectId(),
        organizationId: new Types.ObjectId(orgBId),
        userId: new Types.ObjectId(),
        status: "active",
      }),
    } as never);

    await expect(
      resolveTenantManager(orgAId, new Types.ObjectId().toString())
    ).rejects.toThrow(ForbiddenError);
  });

  it("prevents creating a plot that exceeds parent farm area capacity", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const farmId = new Types.ObjectId();
    vi.spyOn(FarmModel, "findOne").mockResolvedValue({
      _id: farmId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Bounded Estate",
      code: "BE-1",
      totalAreaHectares: 50,
    } as never);

    vi.spyOn(PlotModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    vi.spyOn(PlotModel, "aggregate").mockResolvedValue([
      { allocatedHectares: 42 },
    ] as never);

    await expect(
      createPlot(fullFarmContext, {
        farmId: String(farmId),
        name: "Oversized Plot",
        code: "OP-1",
        area: { value: 12, unit: "hectares" }, // 42 + 12 = 54 > 50
        soilType: "loam",
        status: "available",
        irrigationType: "drip",
        boundaries: { shapeType: "polygon", coordinates: [] },
        gpsCenter: {},
        ownership: { type: "owned" },
      })
    ).rejects.toThrow(ConflictError);
  });

  it("prevents shrinking a farm below the sum of its allocated plots", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const farmId = new Types.ObjectId();
    vi.spyOn(FarmModel, "findOne")
      .mockResolvedValueOnce({
        _id: farmId,
        organizationId: new Types.ObjectId(orgAId),
        name: "Estate",
        code: "EST-1",
        totalAreaHectares: 100,
      } as never);

    vi.spyOn(PlotModel, "aggregate").mockResolvedValue([
      { allocatedHectares: 75 },
    ] as never);

    await expect(
      updateFarm(fullFarmContext, String(farmId), {
        name: "Estate",
        code: "EST-1",
        farmType: "crop",
        status: "active",
        totalArea: { value: 60, unit: "hectares" },
        location: { coordinates: {} },
        ownership: { type: "owned", currency: "USD" },
        coverImage: {},
      })
    ).rejects.toThrow(ConflictError);
  });

  it("blocks deleting farms or plots when linked operational records exist", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const farmId = new Types.ObjectId();
    vi.spyOn(FarmModel, "findOne").mockResolvedValue({
      _id: farmId,
      organizationId: new Types.ObjectId(orgAId),
      name: "Protected Farm",
      code: "PF-1",
    } as never);

    vi.spyOn(PlotModel, "countDocuments").mockResolvedValue(2 as never);
    vi.spyOn(SoilRecordModel, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(WaterSourceModel, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(LandDocumentModel, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(CultivationCycleModel, "countDocuments").mockResolvedValue(0 as never);

    await expect(
      deleteFarm(fullFarmContext, String(farmId))
    ).rejects.toThrow(ConflictError);

    // Cultivated plot cannot be deleted
    const plotId = new Types.ObjectId();
    vi.spyOn(PlotModel, "findOne").mockResolvedValue({
      _id: plotId,
      organizationId: new Types.ObjectId(orgAId),
      farmId,
      name: "Active Cultivated Plot",
      code: "ACP-1",
      status: "cultivated",
    } as never);

    await expect(
      deletePlot(fullFarmContext, String(plotId))
    ).rejects.toThrow(ConflictError);
  });

  it("rejects linking a soil test to a plot belonging to a different farm", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const farmA = new Types.ObjectId();
    const farmB = new Types.ObjectId();
    const plotInFarmB = new Types.ObjectId();

    vi.spyOn(FarmModel, "findOne").mockResolvedValue({
      _id: farmA,
      organizationId: new Types.ObjectId(orgAId),
      name: "Farm A",
    } as never);

    vi.spyOn(PlotModel, "findOne").mockResolvedValue({
      _id: plotInFarmB,
      organizationId: new Types.ObjectId(orgAId),
      farmId: farmB,
      name: "Plot in Farm B",
    } as never);

    await expect(
      createSoilRecord(fullFarmContext, {
        farmId: String(farmA),
        plotId: String(plotInFarmB),
        testedAt: new Date("2026-06-15"),
        soilType: "loam",
        phLevel: 6.5,
        fertility: { fertilityRating: "optimal" },
      })
    ).rejects.toThrow(ValidationError);
  });
});
