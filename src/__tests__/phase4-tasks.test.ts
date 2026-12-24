import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));
import { INITIAL_ROLE_MAP, PERMISSIONS } from "@/lib/auth";
import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import { validateTaskAttachmentFile } from "@/lib/storage/upload.service";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import * as auditService from "@/modules/auth/services/audit.service";
import { CultivationActivityModel } from "@/modules/cultivation/models/cultivation-activity.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { FieldTaskModel } from "@/modules/tasks/models/field-task.model";
import { TaskHistoryModel } from "@/modules/tasks/models/task-history.model";
import {
  createTaskPayloadSchema,
  taskStatusUpdateSchema,
  taskVerifySchema,
} from "@/modules/tasks/schemas/task.schema";
import {
  assignTask,
  createTask,
  deleteTask,
  getTaskById,
  reportTaskProblem,
  updateTaskStatus,
  verifyTask,
} from "@/modules/tasks/services/task.service";

describe("Phase 4 - Task Validation Schemas & Upload Verification", () => {
  it("validates task payloads, completion summary requirement, and rejection reason", () => {
    const validTask = createTaskPayloadSchema.parse({
      title: "Drip Header Flush",
      code: "tsk-2026-01",
      category: "irrigation",
      priority: "high",
      initialMode: "publish",
      scheduledStartAt: "2026-06-01",
      dueDate: "2026-06-04",
      checklistItems: [{ label: "Check pressure gauge", completed: false }],
    });
    expect(validTask.code).toBe("TSK-2026-01");

    // Due date earlier than scheduledStartAt must fail
    expect(
      createTaskPayloadSchema.safeParse({
        title: "Invalid Dates",
        code: "TSK-BAD",
        dueDate: "2026-06-01",
        scheduledStartAt: "2026-06-05",
      }).success
    ).toBe(false);

    // Completing without summary or workerNotes must fail
    expect(
      taskStatusUpdateSchema.safeParse({
        status: "completed",
        completionRecord: { summary: "", workerNotes: "" },
      }).success
    ).toBe(false);

    // Rejecting without rejectionReason must fail
    expect(
      taskVerifySchema.safeParse({
        decision: "rejected",
        rejectionReason: "",
      }).success
    ).toBe(false);
  });

  it("validates JPEG/PDF task attachment signatures and rejects spoofed executables", () => {
    const validJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    expect(validateTaskAttachmentFile(validJpeg, "image/jpeg").extension).toBe(
      "jpg"
    );

    const fakeImage = Buffer.from("#!/bin/sh\nrm -rf /", "utf8");
    expect(() =>
      validateTaskAttachmentFile(fakeImage, "image/png")
    ).toThrow(ValidationError);
  });
});

describe("Phase 4 - Worker vs Supervisor RBAC, Tenant Isolation & Cultivation Activity Sync", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const orgAId = new Types.ObjectId().toString();
  const orgBId = new Types.ObjectId().toString();
  const supervisorUserId = new Types.ObjectId().toString();
  const workerUserId = new Types.ObjectId().toString();
  const otherWorkerUserId = new Types.ObjectId().toString();
  const roleId = new Types.ObjectId().toString();

  const supervisorContext: TenantContext = {
    userId: supervisorUserId,
    organizationId: orgAId,
    roleId,
    roleName: "Agriculture Supervisor",
    permissions: [...PERMISSIONS],
  };

  const workerContext: TenantContext = {
    userId: workerUserId,
    organizationId: orgAId,
    roleId,
    roleName: "Field Worker",
    permissions: INITIAL_ROLE_MAP["field-worker"].permissions,
  };

  it("enforces Field Worker permission boundaries and ownership guards", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    // Worker cannot create, assign, verify, or delete tasks
    await expect(
      createTask(workerContext, {
        title: "Unauthorized Task",
        code: "TSK-NOPE",
        category: "other",
        priority: "low",
        initialMode: "publish",
        dueDate: new Date("2026-07-01"),
        checklistItems: [],
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      verifyTask(workerContext, new Types.ObjectId().toString(), {
        decision: "approved",
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      assignTask(workerContext, new Types.ObjectId().toString(), {
        assigneeMembershipId: new Types.ObjectId().toString(),
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      deleteTask(workerContext, new Types.ObjectId().toString())
    ).rejects.toThrow(ForbiddenError);

    // Worker cannot update another worker's assigned task
    const otherTaskId = new Types.ObjectId();
    vi.spyOn(FieldTaskModel, "findOne").mockResolvedValue({
      _id: otherTaskId,
      organizationId: new Types.ObjectId(orgAId),
      assigneeUserId: new Types.ObjectId(otherWorkerUserId),
      status: "assigned",
    } as never);

    await expect(
      updateTaskStatus(workerContext, String(otherTaskId), {
        status: "in_progress",
      })
    ).rejects.toThrow(ForbiddenError);

    // Worker cannot cancel even their own assigned task
    vi.spyOn(FieldTaskModel, "findOne").mockResolvedValue({
      _id: otherTaskId,
      organizationId: new Types.ObjectId(orgAId),
      assigneeUserId: new Types.ObjectId(workerUserId),
      status: "assigned",
    } as never);

    await expect(
      updateTaskStatus(workerContext, String(otherTaskId), {
        status: "cancelled",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks cross-organization access and mismatched plot/farm task links", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);

    const orgBTaskId = new Types.ObjectId();
    vi.spyOn(FieldTaskModel, "findOne").mockResolvedValue({
      _id: orgBTaskId,
      organizationId: new Types.ObjectId(orgBId),
      title: "Org B Secret Task",
      code: "OBT-1",
    } as never);

    await expect(
      getTaskById(supervisorContext, String(orgBTaskId))
    ).rejects.toThrow(ForbiddenError);

    // Mismatched cultivation cycle farm/plot
    vi.spyOn(FieldTaskModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    const cycleFarmId = new Types.ObjectId();
    const otherFarmId = new Types.ObjectId();
    const cycleId = new Types.ObjectId();

    vi.spyOn(CultivationCycleModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: cycleId,
        organizationId: new Types.ObjectId(orgAId),
        farmId: cycleFarmId,
        plotId: new Types.ObjectId(),
      }),
    } as never);

    await expect(
      createTask(supervisorContext, {
        title: "Cross-Farm Link Mismatch",
        code: "TSK-MISMATCH",
        category: "irrigation",
        priority: "medium",
        initialMode: "publish",
        farmId: String(otherFarmId),
        cultivationCycleId: String(cycleId),
        dueDate: new Date("2026-07-01"),
        checklistItems: [],
      })
    ).rejects.toThrow(ValidationError);

    // Suspended member cannot be assigned
    vi.spyOn(MembershipModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: new Types.ObjectId(),
        organizationId: new Types.ObjectId(orgAId),
        userId: new Types.ObjectId(),
        status: "suspended",
      }),
    } as never);

    vi.spyOn(FieldTaskModel, "findOne").mockResolvedValue({
      _id: new Types.ObjectId(),
      organizationId: new Types.ObjectId(orgAId),
      status: "pending",
    } as never);

    await expect(
      assignTask(supervisorContext, new Types.ObjectId().toString(), {
        assigneeMembershipId: new Types.ObjectId().toString(),
      })
    ).rejects.toThrow(ValidationError);
  });

  it("syncs completed cycle-linked tasks to cultivation activities and supports supervisor verification", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(dbModule, "withTransaction").mockImplementation(async (fn) =>
      fn(undefined)
    );
    const auditSpy = vi
      .spyOn(auditService, "recordAuditLog")
      .mockResolvedValue(undefined);
    const historySpy = vi
      .spyOn(TaskHistoryModel, "create")
      .mockResolvedValue([] as never);

    const farmId = new Types.ObjectId();
    const plotId = new Types.ObjectId();
    const cropId = new Types.ObjectId();
    const cycleId = new Types.ObjectId();
    const taskId = new Types.ObjectId();
    const activityId = new Types.ObjectId();

    const taskSaveSpy = vi.fn().mockResolvedValue(undefined);
    const taskDoc = {
      _id: taskId,
      organizationId: new Types.ObjectId(orgAId),
      title: "Morning Drip Irrigation Cycle",
      code: "TSK-IRR-10",
      description: "Irrigate wheat block",
      category: "irrigation" as const,
      priority: "high" as const,
      status: "in_progress" as const,
      farmId,
      plotId,
      cultivationCycleId: cycleId,
      cultivationStageId: null,
      linkedCultivationActivityId: null as Types.ObjectId | null,
      assigneeMembershipId: new Types.ObjectId(),
      assigneeUserId: new Types.ObjectId(workerUserId),
      assigneeName: "Carlos Mendez",
      supervisorMembershipId: null,
      supervisorUserId: null,
      supervisorName: null,
      assignedAt: new Date(),
      dueDate: new Date("2026-07-10"),
      scheduledStartAt: null,
      startedAt: new Date(),
      completedAt: null as Date | null,
      verifiedAt: null as Date | null,
      estimatedDurationHours: 2,
      actualDurationHours: null as number | null,
      checklistItems: [],
      completionRecord: {},
      verificationRecord: {},
      problemReports: [],
      attachments: [],
      notes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      updatedBy: new Types.ObjectId(workerUserId),
      save: taskSaveSpy,
    };

    vi.spyOn(FieldTaskModel, "findOne").mockResolvedValue(taskDoc as never);
    vi.spyOn(UserModel, "findById").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ name: "Carlos Mendez" }),
      }),
    } as never);
    vi.spyOn(CultivationCycleModel, "findOne").mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: cycleId,
        organizationId: new Types.ObjectId(orgAId),
        farmId,
        plotId,
        cropId,
        name: "Autumn Winter Wheat",
      }),
    } as never);

    const activityCreateSpy = vi
      .spyOn(CultivationActivityModel, "create")
      .mockResolvedValue([{ _id: activityId }] as never);

    // Hydration queries inside getTaskById
    vi.spyOn(FarmModel, "find").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: farmId, name: "North Farm" }]),
      }),
    } as never);
    vi.spyOn(PlotModel, "find").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: plotId, name: "Plot A" }]),
      }),
    } as never);
    vi.spyOn(CultivationCycleModel, "find").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi
          .fn()
          .mockResolvedValue([{ _id: cycleId, name: "Autumn Winter Wheat" }]),
      }),
    } as never);

    const submitted = await updateTaskStatus(workerContext, String(taskId), {
      status: "completed",
      actualDurationHours: 2,
      completionRecord: {
        summary: "Irrigated Plot A with 15,000L",
        workerNotes: "All nozzles flowing evenly",
        activityDetails: {
          waterVolumeLiters: 15000,
          durationMinutes: 120,
          irrigationMethod: "Drip",
        },
      },
    });

    expect(submitted.status).toBe("completed");
    expect(submitted.linkedCultivationActivityId).toBe(String(activityId));
    expect(activityCreateSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalled();
    expect(historySpy).toHaveBeenCalledTimes(2); // submitted_for_verification + cultivation_activity_synced

    // Now supervisor verifies the task -> updates existing cultivation activity cleanly
    const existingActivitySave = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(CultivationActivityModel, "findOne").mockResolvedValue({
      _id: activityId,
      organizationId: new Types.ObjectId(orgAId),
      activityType: "irrigation",
      title: "Morning Drip Irrigation Cycle",
      performedAt: new Date(),
      details: {},
      notes: "",
      save: existingActivitySave,
    } as never);

    const verified = await verifyTask(supervisorContext, String(taskId), {
      decision: "approved",
      supervisorNotes: "Volume & pressure log confirmed",
    });

    expect(verified.status).toBe("verified");
    expect(verified.verificationRecord.decision).toBe("approved");
    expect(existingActivitySave).toHaveBeenCalledTimes(1);

    // Verified tasks cannot be deleted
    await expect(
      deleteTask(supervisorContext, String(taskId))
    ).rejects.toThrow(ConflictError);
  });

  it("allows assigned workers to report field problems and records history", async () => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue({} as never);
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue(undefined);
    const historySpy = vi
      .spyOn(TaskHistoryModel, "create")
      .mockResolvedValue([] as never);

    const taskId = new Types.ObjectId();
    const saveSpy = vi.fn().mockResolvedValue(undefined);
    const taskDoc = {
      _id: taskId,
      organizationId: new Types.ObjectId(orgAId),
      title: "Check Pump Valve",
      code: "TSK-PUMP",
      category: "maintenance" as const,
      priority: "urgent" as const,
      status: "in_progress" as const,
      dueDate: new Date("2026-07-02"),
      assigneeUserId: new Types.ObjectId(workerUserId),
      assigneeName: "Carlos Mendez",
      checklistItems: [],
      completionRecord: {},
      verificationRecord: {},
      problemReports: [] as unknown[],
      attachments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      save: saveSpy,
    };

    vi.spyOn(FieldTaskModel, "findOne").mockResolvedValue(taskDoc as never);
    vi.spyOn(UserModel, "findById").mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ name: "Carlos Mendez" }),
      }),
    } as never);

    const updated = await reportTaskProblem(workerContext, String(taskId), {
      severity: "high",
      description: "Main PVC manifold gasket leaking near zone 3 valve",
    });

    expect(updated.problemReports).toHaveLength(1);
    expect(updated.problemReports[0].severity).toBe("high");
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(historySpy).toHaveBeenCalledTimes(1);
  });
});
