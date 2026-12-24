import { Types, type ClientSession, type HydratedDocument } from "mongoose";
import {
  assertAnyPermission,
  assertPermission,
  assertRecordBelongsToTenant,
  hasPermission,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { buildPaginationMeta, normalizePagination } from "@/lib/utils/pagination";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { CultivationActivityModel } from "@/modules/cultivation/models/cultivation-activity.model";
import { CultivationCycleModel } from "@/modules/cultivation/models/cultivation-cycle.model";
import { CultivationStageModel } from "@/modules/cultivation/models/cultivation-stage.model";
import { FarmModel } from "@/modules/farms/models/farm.model";
import { PlotModel } from "@/modules/farms/models/plot.model";
import {
  requireTenantFarm,
  requireTenantPlot,
} from "@/modules/farms/services/farm-guards";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import type { PaginatedResult, PaginationParams } from "@/types";
import {
  TASK_ALLOWED_TRANSITIONS,
  TASK_CATEGORY_TO_ACTIVITY_TYPE,
  type TaskHistoryEventType,
  type TaskStatus,
} from "../constants/task.constants";
import {
  FieldTaskModel,
  type FieldTaskDocument,
  type TaskActivityDetails,
} from "../models/field-task.model";
import {
  TaskHistoryModel,
  type TaskHistoryDocument,
} from "../models/task-history.model";
import type {
  CreateTaskPayloadInput,
  TaskAssignInput,
  TaskAttachmentPayloadInput,
  TaskProblemReportInput,
  TaskStatusUpdateInput,
  TaskVerifyInput,
  UpdateTaskPayloadInput,
} from "../schemas/task.schema";

export interface FieldTaskDTO {
  id: string;
  organizationId: string;
  title: string;
  code: string;
  description: string | null;
  category: FieldTaskDocument["category"];
  priority: FieldTaskDocument["priority"];
  status: FieldTaskDocument["status"];
  farmId: string | null;
  farmName: string | null;
  plotId: string | null;
  plotName: string | null;
  cultivationCycleId: string | null;
  cultivationCycleName: string | null;
  cultivationStageId: string | null;
  cultivationStageName: string | null;
  linkedCultivationActivityId: string | null;
  assigneeMembershipId: string | null;
  assigneeUserId: string | null;
  assigneeName: string | null;
  supervisorMembershipId: string | null;
  supervisorUserId: string | null;
  supervisorName: string | null;
  assignedAt: string | null;
  dueDate: string;
  scheduledStartAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  verifiedAt: string | null;
  estimatedDurationHours: number | null;
  actualDurationHours: number | null;
  checklistItems: { label: string; completed: boolean }[];
  completionRecord: {
    summary: string | null;
    workerNotes: string | null;
    problemsEncountered: string | null;
    materialsUsed: string | null;
    weatherNotes: string | null;
    activityDetails: TaskActivityDetails;
    submittedAt: string | null;
  };
  verificationRecord: {
    decision: "approved" | "rejected" | null;
    supervisorNotes: string | null;
    rejectionReason: string | null;
    reviewedByName: string | null;
    reviewedAt: string | null;
  };
  problemReports: {
    id: string;
    reportedByName: string;
    severity: string;
    description: string;
    resolved: boolean;
    reportedAt: string;
  }[];
  attachments: {
    id: string;
    url: string;
    key: string;
    provider: "s3" | "cloudinary" | "external";
    mimeType: string;
    sizeBytes: number | null;
    originalFilename: string | null;
    attachmentType: "photo" | "document";
    caption: string | null;
    uploadedByName: string;
    uploadedAt: string;
  }[];
  isOverdue: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskHistoryDTO {
  id: string;
  taskId: string;
  taskCode: string;
  taskTitle: string;
  eventType: TaskHistoryEventType;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  actorName: string;
  comment: string | null;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface TeamProductivityItem {
  userId: string;
  name: string;
  assigned: number;
  inProgress: number;
  completed: number;
  verified: number;
  rejected: number;
  overdue: number;
  onTimeVerifiedRate: number;
}

export interface TaskDashboardStats {
  totalTasks: number;
  draftCount: number;
  pendingCount: number;
  assignedCount: number;
  inProgressCount: number;
  completedCount: number;
  verifiedCount: number;
  rejectedCount: number;
  cancelledCount: number;
  overdueCount: number;
  totalAttachments: number;
  openProblemsCount: number;
  byStatus: { status: string; count: number }[];
  byPriority: { priority: string; count: number }[];
  byCategory: { category: string; count: number }[];
  teamProductivity: TeamProductivityItem[];
}

async function resolveActorName(userId: string): Promise<string> {
  const actor = await UserModel.findById(userId).select("name").lean();
  return actor?.name ?? "Operator";
}

async function resolveTenantActiveMember(
  organizationId: string,
  membershipId?: string | null
): Promise<{
  membershipId: Types.ObjectId | null;
  userId: Types.ObjectId | null;
  name: string | null;
}> {
  if (!membershipId) {
    return { membershipId: null, userId: null, name: null };
  }

  const membership = await MembershipModel.findOne({
    _id: new Types.ObjectId(membershipId),
    deletedAt: null,
  }).lean();

  if (!membership) {
    throw new NotFoundError("Selected team member was not found");
  }

  assertRecordBelongsToTenant(membership.organizationId, organizationId);

  if (membership.status !== "active") {
    throw new ValidationError("Selected team member does not hold an active membership");
  }

  const user = await UserModel.findById(membership.userId)
    .select("name")
    .lean();

  return {
    membershipId: membership._id,
    userId: membership.userId,
    name: user?.name ?? "Team Member",
  };
}

async function resolveTaskLinks(
  organizationId: string,
  input: {
    farmId?: string | null;
    plotId?: string | null;
    cultivationCycleId?: string | null;
    cultivationStageId?: string | null;
  }
): Promise<{
  farmId: Types.ObjectId | null;
  plotId: Types.ObjectId | null;
  cultivationCycleId: Types.ObjectId | null;
  cultivationStageId: Types.ObjectId | null;
}> {
  if (input.cultivationStageId && !input.cultivationCycleId) {
    throw new ValidationError(
      "Linking a lifecycle stage requires selecting its cultivation cycle"
    );
  }

  let resolvedFarmId: Types.ObjectId | null = input.farmId
    ? new Types.ObjectId(input.farmId)
    : null;
  let resolvedPlotId: Types.ObjectId | null = input.plotId
    ? new Types.ObjectId(input.plotId)
    : null;
  let resolvedCycleId: Types.ObjectId | null = null;
  let resolvedStageId: Types.ObjectId | null = null;

  if (input.cultivationCycleId) {
    const cycle = await CultivationCycleModel.findOne({
      _id: new Types.ObjectId(input.cultivationCycleId),
      deletedAt: null,
    }).lean();
    if (!cycle) {
      throw new NotFoundError("Cultivation cycle not found");
    }
    assertRecordBelongsToTenant(cycle.organizationId, organizationId);

    if (resolvedFarmId && String(resolvedFarmId) !== String(cycle.farmId)) {
      throw new ValidationError(
        "Selected farm does not match the cultivation cycle's farm"
      );
    }
    if (resolvedPlotId && String(resolvedPlotId) !== String(cycle.plotId)) {
      throw new ValidationError(
        "Selected plot does not match the cultivation cycle's plot"
      );
    }

    resolvedFarmId = cycle.farmId;
    resolvedPlotId = cycle.plotId;
    resolvedCycleId = cycle._id;

    if (input.cultivationStageId) {
      const stage = await CultivationStageModel.findOne({
        _id: new Types.ObjectId(input.cultivationStageId),
        cultivationCycleId: cycle._id,
        organizationId: new Types.ObjectId(organizationId),
        deletedAt: null,
      }).lean();
      if (!stage) {
        throw new ValidationError(
          "Selected lifecycle stage does not belong to the chosen cultivation cycle"
        );
      }
      resolvedStageId = stage._id;
    }
  } else if (resolvedPlotId) {
    const plot = await requireTenantPlot(
      organizationId,
      String(resolvedPlotId),
      resolvedFarmId ? String(resolvedFarmId) : undefined
    );
    resolvedFarmId = plot.farmId;
    resolvedPlotId = plot._id;
  } else if (resolvedFarmId) {
    const farm = await requireTenantFarm(organizationId, String(resolvedFarmId));
    resolvedFarmId = farm._id;
  }

  return {
    farmId: resolvedFarmId,
    plotId: resolvedPlotId,
    cultivationCycleId: resolvedCycleId,
    cultivationStageId: resolvedStageId,
  };
}

async function appendTaskHistory(
  params: {
    organizationId: string;
    taskId: Types.ObjectId;
    eventType: TaskHistoryEventType;
    fromStatus?: TaskStatus | null;
    toStatus?: TaskStatus | null;
    fromAssigneeUserId?: Types.ObjectId | null;
    toAssigneeUserId?: Types.ObjectId | null;
    actorUserId: string;
    actorName: string;
    comment?: string | null;
    metadata?: Record<string, unknown>;
    session?: ClientSession;
  }
): Promise<void> {
  const doc = {
    organizationId: new Types.ObjectId(params.organizationId),
    taskId: params.taskId,
    eventType: params.eventType,
    fromStatus: params.fromStatus ?? null,
    toStatus: params.toStatus ?? null,
    fromAssigneeUserId: params.fromAssigneeUserId ?? null,
    toAssigneeUserId: params.toAssigneeUserId ?? null,
    actorUserId: new Types.ObjectId(params.actorUserId),
    actorName: params.actorName,
    comment: params.comment ?? null,
    metadata: params.metadata ?? {},
    occurredAt: new Date(),
    createdBy: new Types.ObjectId(params.actorUserId),
    updatedBy: new Types.ObjectId(params.actorUserId),
  };

  if (params.session) {
    await TaskHistoryModel.create([doc], { session: params.session });
  } else {
    await TaskHistoryModel.create(doc);
  }
}

async function syncLinkedCultivationActivity(
  params: {
    context: TenantContext;
    task: HydratedDocument<FieldTaskDocument>;
    actorName: string;
    session?: ClientSession | null;
  }
): Promise<void> {
  const { context, task, actorName, session } = params;
  if (!task.cultivationCycleId) return;
  if (task.status !== "completed" && task.status !== "verified") return;

  const cycle = await CultivationCycleModel.findOne({
    _id: task.cultivationCycleId,
    organizationId: new Types.ObjectId(context.organizationId),
    deletedAt: null,
  }).lean();
  if (!cycle) return;

  const mappedType = TASK_CATEGORY_TO_ACTIVITY_TYPE[task.category] ?? "other";
  const noteParts = [
    task.completionRecord?.summary,
    task.completionRecord?.workerNotes,
    task.completionRecord?.materialsUsed
      ? `Materials: ${task.completionRecord.materialsUsed}`
      : null,
    task.verificationRecord?.decision === "approved" &&
    task.verificationRecord?.supervisorNotes
      ? `Supervisor Verification: ${task.verificationRecord.supervisorNotes}`
      : null,
  ].filter(Boolean);

  const combinedTitle =
    task.status === "verified"
      ? `${task.title} (Task ${task.code} · Verified)`
      : `${task.title} (Task ${task.code})`;

  if (task.linkedCultivationActivityId) {
    const existing = await CultivationActivityModel.findOne({
      _id: task.linkedCultivationActivityId,
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    });
    if (existing) {
      existing.activityType = mappedType;
      existing.title = combinedTitle.slice(0, 160);
      existing.performedAt = task.completedAt ?? new Date();
      existing.details = (task.completionRecord?.activityDetails ??
        {}) as typeof existing.details;
      existing.notes = noteParts.join("\n").slice(0, 2000) || null;
      existing.updatedBy = new Types.ObjectId(context.userId);
      await existing.save(session ? { session } : undefined);
    }
  } else {
    const [createdActivity] = await CultivationActivityModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          cultivationCycleId: cycle._id,
          stageId: task.cultivationStageId ?? null,
          farmId: cycle.farmId,
          plotId: cycle.plotId,
          cropId: cycle.cropId,
          activityType: mappedType,
          title: combinedTitle.slice(0, 160),
          performedAt: task.completedAt ?? new Date(),
          performedByUserId: task.assigneeUserId ?? new Types.ObjectId(context.userId),
          performedByName: task.assigneeName ?? actorName,
          details: task.completionRecord?.activityDetails ?? {},
          notes: noteParts.join("\n").slice(0, 2000) || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    task.linkedCultivationActivityId = createdActivity._id;
    await task.save(session ? { session } : undefined);

    await appendTaskHistory({
      organizationId: context.organizationId,
      taskId: task._id,
      eventType: "cultivation_activity_synced",
      fromStatus: task.status,
      toStatus: task.status,
      actorUserId: context.userId,
      actorName,
      comment: `Synced completion to cultivation activity ledger (${mappedType})`,
      metadata: {
        cultivationActivityId: String(createdActivity._id),
        cultivationCycleId: String(cycle._id),
      },
      session: session ?? undefined,
    });
  }
}

function assertTaskExecutionAccess(
  context: TenantContext,
  task: FieldTaskDocument
): void {
  const isManagerOrSupervisor =
    hasPermission(context.permissions, "tasks.assign") ||
    hasPermission(context.permissions, "tasks.verify");
  if (isManagerOrSupervisor) return;

  if (!task.assigneeUserId || String(task.assigneeUserId) !== context.userId) {
    throw new ForbiddenError(
      "You can only update progress or attachments on tasks assigned to you"
    );
  }
}

async function requireTenantTask(
  organizationId: string,
  taskId: string
): Promise<HydratedDocument<FieldTaskDocument>> {
  const task = await FieldTaskModel.findOne({
    _id: new Types.ObjectId(taskId),
    deletedAt: null,
  });
  if (!task) {
    throw new NotFoundError("Field task not found");
  }
  assertRecordBelongsToTenant(task.organizationId, organizationId);
  return task;
}

async function hydrateTasks(
  organizationId: string,
  tasks: FieldTaskDocument[]
): Promise<FieldTaskDTO[]> {
  if (tasks.length === 0) return [];
  const orgObjectId = new Types.ObjectId(organizationId);

  const farmIds = tasks
    .map((t) => t.farmId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const plotIds = tasks
    .map((t) => t.plotId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const cycleIds = tasks
    .map((t) => t.cultivationCycleId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const stageIds = tasks
    .map((t) => t.cultivationStageId)
    .filter((id): id is Types.ObjectId => Boolean(id));

  const [farms, plots, cycles, stages] = await Promise.all([
    farmIds.length > 0
      ? FarmModel.find({ _id: { $in: farmIds }, organizationId: orgObjectId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    plotIds.length > 0
      ? PlotModel.find({ _id: { $in: plotIds }, organizationId: orgObjectId })
          .select("name")
          .lean()
      : Promise.resolve([]),
    cycleIds.length > 0
      ? CultivationCycleModel.find({
          _id: { $in: cycleIds },
          organizationId: orgObjectId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
    stageIds.length > 0
      ? CultivationStageModel.find({
          _id: { $in: stageIds },
          organizationId: orgObjectId,
        })
          .select("name")
          .lean()
      : Promise.resolve([]),
  ]);

  const farmMap = new Map(farms.map((f) => [String(f._id), f.name]));
  const plotMap = new Map(plots.map((p) => [String(p._id), p.name]));
  const cycleMap = new Map(cycles.map((c) => [String(c._id), c.name]));
  const stageMap = new Map(stages.map((s) => [String(s._id), s.name]));

  const nowMs = Date.now();

  return tasks.map((doc) => {
    const terminalOrDone =
      doc.status === "completed" ||
      doc.status === "verified" ||
      doc.status === "cancelled";
    const isOverdue = !terminalOrDone && doc.dueDate.getTime() < nowMs;

    return {
      id: String(doc._id),
      organizationId: String(doc.organizationId),
      title: doc.title,
      code: doc.code,
      description: doc.description ?? null,
      category: doc.category,
      priority: doc.priority,
      status: doc.status,
      farmId: doc.farmId ? String(doc.farmId) : null,
      farmName: doc.farmId ? (farmMap.get(String(doc.farmId)) ?? null) : null,
      plotId: doc.plotId ? String(doc.plotId) : null,
      plotName: doc.plotId ? (plotMap.get(String(doc.plotId)) ?? null) : null,
      cultivationCycleId: doc.cultivationCycleId
        ? String(doc.cultivationCycleId)
        : null,
      cultivationCycleName: doc.cultivationCycleId
        ? (cycleMap.get(String(doc.cultivationCycleId)) ?? null)
        : null,
      cultivationStageId: doc.cultivationStageId
        ? String(doc.cultivationStageId)
        : null,
      cultivationStageName: doc.cultivationStageId
        ? (stageMap.get(String(doc.cultivationStageId)) ?? null)
        : null,
      linkedCultivationActivityId: doc.linkedCultivationActivityId
        ? String(doc.linkedCultivationActivityId)
        : null,
      assigneeMembershipId: doc.assigneeMembershipId
        ? String(doc.assigneeMembershipId)
        : null,
      assigneeUserId: doc.assigneeUserId ? String(doc.assigneeUserId) : null,
      assigneeName: doc.assigneeName ?? null,
      supervisorMembershipId: doc.supervisorMembershipId
        ? String(doc.supervisorMembershipId)
        : null,
      supervisorUserId: doc.supervisorUserId
        ? String(doc.supervisorUserId)
        : null,
      supervisorName: doc.supervisorName ?? null,
      assignedAt: doc.assignedAt ? doc.assignedAt.toISOString() : null,
      dueDate: doc.dueDate.toISOString(),
      scheduledStartAt: doc.scheduledStartAt
        ? doc.scheduledStartAt.toISOString()
        : null,
      startedAt: doc.startedAt ? doc.startedAt.toISOString() : null,
      completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
      verifiedAt: doc.verifiedAt ? doc.verifiedAt.toISOString() : null,
      estimatedDurationHours: doc.estimatedDurationHours ?? null,
      actualDurationHours: doc.actualDurationHours ?? null,
      checklistItems: doc.checklistItems ?? [],
      completionRecord: {
        summary: doc.completionRecord?.summary ?? null,
        workerNotes: doc.completionRecord?.workerNotes ?? null,
        problemsEncountered: doc.completionRecord?.problemsEncountered ?? null,
        materialsUsed: doc.completionRecord?.materialsUsed ?? null,
        weatherNotes: doc.completionRecord?.weatherNotes ?? null,
        activityDetails: doc.completionRecord?.activityDetails ?? {},
        submittedAt: doc.completionRecord?.submittedAt
          ? doc.completionRecord.submittedAt.toISOString()
          : null,
      },
      verificationRecord: {
        decision: doc.verificationRecord?.decision ?? null,
        supervisorNotes: doc.verificationRecord?.supervisorNotes ?? null,
        rejectionReason: doc.verificationRecord?.rejectionReason ?? null,
        reviewedByName: doc.verificationRecord?.reviewedByName ?? null,
        reviewedAt: doc.verificationRecord?.reviewedAt
          ? doc.verificationRecord.reviewedAt.toISOString()
          : null,
      },
      problemReports: (doc.problemReports ?? []).map((p) => ({
        id: String(p._id ?? ""),
        reportedByName: p.reportedByName,
        severity: p.severity,
        description: p.description,
        resolved: p.resolved,
        reportedAt: p.reportedAt.toISOString(),
      })),
      attachments: (doc.attachments ?? []).map((att) => ({
        id: String(att._id ?? ""),
        url: att.url,
        key: att.key,
        provider: att.provider,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes ?? null,
        originalFilename: att.originalFilename ?? null,
        attachmentType: att.attachmentType,
        caption: att.caption ?? null,
        uploadedByName: att.uploadedByName,
        uploadedAt: att.uploadedAt.toISOString(),
      })),
      isOverdue,
      notes: doc.notes ?? null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  });
}

// ============================================================================
// Task Queries & CRUD
// ============================================================================

export async function listTasks(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    status?: string;
    priority?: string;
    category?: string;
    farmId?: string;
    plotId?: string;
    cultivationCycleId?: string;
    assigneeUserId?: string;
    scope?: "all" | "my" | "team" | "pending_review";
    dueFrom?: Date | null;
    dueTo?: Date | null;
  } = {}
): Promise<PaginatedResult<FieldTaskDTO>> {
  assertPermission(context.permissions, "tasks.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, [
    "dueDate",
    "createdAt",
    "priority",
    "status",
    "title",
  ]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.status) filter.status = params.status;
  if (params.priority) filter.priority = params.priority;
  if (params.category) filter.category = params.category;
  if (params.farmId) filter.farmId = new Types.ObjectId(params.farmId);
  if (params.plotId) filter.plotId = new Types.ObjectId(params.plotId);
  if (params.cultivationCycleId) {
    filter.cultivationCycleId = new Types.ObjectId(params.cultivationCycleId);
  }
  if (params.assigneeUserId) {
    filter.assigneeUserId = new Types.ObjectId(params.assigneeUserId);
  }

  if (params.scope === "my") {
    filter.assigneeUserId = new Types.ObjectId(context.userId);
  } else if (params.scope === "pending_review") {
    filter.status = "completed";
  }

  if (params.dueFrom || params.dueTo) {
    const dueRange: Record<string, Date> = {};
    if (params.dueFrom) dueRange.$gte = params.dueFrom;
    if (params.dueTo) dueRange.$lte = params.dueTo;
    filter.dueDate = dueRange;
  }

  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { code: { $regex: escaped, $options: "i" } },
      { assigneeName: { $regex: escaped, $options: "i" } },
      { description: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    FieldTaskModel.find(filter)
      .sort(normalized.sortRecord)
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    FieldTaskModel.countDocuments(filter),
  ]);

  const items = await hydrateTasks(
    context.organizationId,
    docs as FieldTaskDocument[]
  );

  return {
    items,
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getTaskById(
  context: TenantContext,
  taskId: string
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.view");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  const [dto] = await hydrateTasks(context.organizationId, [task]);
  return dto;
}

export async function createTask(
  context: TenantContext,
  input: CreateTaskPayloadInput
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.create");
  await connectToDatabase();

  const existingCode = await FieldTaskModel.findOne(
    withTenantFilter(context.organizationId, { code: input.code })
  ).lean();
  if (existingCode) {
    throw new ConflictError(`Task code "${input.code}" already exists`);
  }

  const links = await resolveTaskLinks(context.organizationId, input);
  if (input.assigneeMembershipId) {
    assertPermission(context.permissions, "tasks.assign");
  }

  const assignee = await resolveTenantActiveMember(
    context.organizationId,
    input.assigneeMembershipId
  );
  const supervisor = await resolveTenantActiveMember(
    context.organizationId,
    input.supervisorMembershipId
  );
  const actorName = await resolveActorName(context.userId);

  const initialStatus: TaskStatus =
    input.initialMode === "draft"
      ? "draft"
      : assignee.userId
        ? "assigned"
        : "pending";

  const created = await withTransaction(async (session) => {
    const [taskDoc] = await FieldTaskModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          title: input.title.trim(),
          code: input.code,
          description: input.description || null,
          category: input.category,
          priority: input.priority,
          status: initialStatus,
          farmId: links.farmId,
          plotId: links.plotId,
          cultivationCycleId: links.cultivationCycleId,
          cultivationStageId: links.cultivationStageId,
          assigneeMembershipId: assignee.membershipId,
          assigneeUserId: assignee.userId,
          assigneeName: assignee.name,
          supervisorMembershipId: supervisor.membershipId,
          supervisorUserId: supervisor.userId,
          supervisorName: supervisor.name,
          assignedAt: assignee.userId ? new Date() : null,
          assignedByUserId: assignee.userId
            ? new Types.ObjectId(context.userId)
            : null,
          dueDate: input.dueDate,
          scheduledStartAt: input.scheduledStartAt ?? null,
          estimatedDurationHours: input.estimatedDurationHours ?? null,
          checklistItems: input.checklistItems ?? [],
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    await appendTaskHistory({
      organizationId: context.organizationId,
      taskId: taskDoc._id,
      eventType: "created",
      fromStatus: null,
      toStatus: initialStatus,
      toAssigneeUserId: assignee.userId,
      actorUserId: context.userId,
      actorName,
      comment: assignee.name
        ? `Task created and assigned to ${assignee.name}`
        : `Task created with status ${initialStatus}`,
      session: session ?? undefined,
    });

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "task.create",
      resourceType: "task",
      resourceId: String(taskDoc._id),
      metadata: {
        code: taskDoc.code,
        status: initialStatus,
        priority: taskDoc.priority,
      },
      session: session ?? undefined,
    });

    return taskDoc;
  });

  const [dto] = await hydrateTasks(context.organizationId, [created]);
  return dto;
}

export async function updateTaskDetails(
  context: TenantContext,
  taskId: string,
  input: UpdateTaskPayloadInput
): Promise<FieldTaskDTO> {
  assertAnyPermission(context.permissions, ["tasks.create", "tasks.assign"]);
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  if (task.status === "verified" || task.status === "cancelled") {
    throw new ConflictError(
      `Cannot edit a task after it is ${task.status}`
    );
  }

  const links = await resolveTaskLinks(context.organizationId, input);
  const supervisor = await resolveTenantActiveMember(
    context.organizationId,
    input.supervisorMembershipId
  );
  const actorName = await resolveActorName(context.userId);

  task.title = input.title.trim();
  task.description = input.description || null;
  task.category = input.category;
  task.priority = input.priority;
  task.farmId = links.farmId;
  task.plotId = links.plotId;
  task.cultivationCycleId = links.cultivationCycleId;
  task.cultivationStageId = links.cultivationStageId;
  task.supervisorMembershipId = supervisor.membershipId;
  task.supervisorUserId = supervisor.userId;
  task.supervisorName = supervisor.name;
  task.dueDate = input.dueDate;
  task.scheduledStartAt = input.scheduledStartAt ?? null;
  task.estimatedDurationHours = input.estimatedDurationHours ?? null;
  task.checklistItems = input.checklistItems ?? [];
  task.notes = input.notes || null;
  task.updatedBy = new Types.ObjectId(context.userId);
  await task.save();

  await appendTaskHistory({
    organizationId: context.organizationId,
    taskId: task._id,
    eventType: "updated",
    fromStatus: task.status,
    toStatus: task.status,
    actorUserId: context.userId,
    actorName,
    comment: "Updated task schedule, scope, or checklist",
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "task.update",
    resourceType: "task",
    resourceId: String(task._id),
    metadata: { code: task.code },
  });

  return getTaskById(context, String(task._id));
}

export async function assignTask(
  context: TenantContext,
  taskId: string,
  input: TaskAssignInput
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.assign");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  if (task.status === "verified" || task.status === "cancelled") {
    throw new ConflictError(
      `Cannot reassign a task in "${task.status}" status`
    );
  }

  const prevAssigneeId = task.assigneeUserId ?? null;
  const prevStatus = task.status;

  const nextAssignee = await resolveTenantActiveMember(
    context.organizationId,
    input.assigneeMembershipId
  );
  const actorName = await resolveActorName(context.userId);

  if (input.supervisorMembershipId !== undefined) {
    const nextSupervisor = await resolveTenantActiveMember(
      context.organizationId,
      input.supervisorMembershipId
    );
    task.supervisorMembershipId = nextSupervisor.membershipId;
    task.supervisorUserId = nextSupervisor.userId;
    task.supervisorName = nextSupervisor.name;
  }

  if (input.dueDate) {
    task.dueDate = input.dueDate;
  }

  let nextStatus: TaskStatus = task.status;
  if (nextAssignee.userId) {
    if (
      task.status === "draft" ||
      task.status === "pending" ||
      task.status === "rejected"
    ) {
      nextStatus = "assigned";
    }
  } else if (task.status === "assigned") {
    nextStatus = "pending";
  }

  const isReassign = Boolean(
    prevAssigneeId &&
      nextAssignee.userId &&
      String(prevAssigneeId) !== String(nextAssignee.userId)
  );
  const eventType: TaskHistoryEventType = isReassign
    ? "reassigned"
    : "assigned";

  await withTransaction(async (session) => {
    task.assigneeMembershipId = nextAssignee.membershipId;
    task.assigneeUserId = nextAssignee.userId;
    task.assigneeName = nextAssignee.name;
    task.assignedAt = nextAssignee.userId ? new Date() : null;
    task.assignedByUserId = nextAssignee.userId
      ? new Types.ObjectId(context.userId)
      : null;
    task.status = nextStatus;
    task.updatedBy = new Types.ObjectId(context.userId);
    await task.save(session ? { session } : undefined);

    await appendTaskHistory({
      organizationId: context.organizationId,
      taskId: task._id,
      eventType,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      fromAssigneeUserId: prevAssigneeId,
      toAssigneeUserId: nextAssignee.userId,
      actorUserId: context.userId,
      actorName,
      comment:
        input.comment ||
        (nextAssignee.name
          ? `${isReassign ? "Reassigned" : "Assigned"} to ${nextAssignee.name}`
          : "Unassigned task"),
      session: session ?? undefined,
    });

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: isReassign ? "task.reassign" : "task.assign",
      resourceType: "task",
      resourceId: String(task._id),
      metadata: {
        fromStatus: prevStatus,
        toStatus: nextStatus,
        assigneeName: nextAssignee.name,
      },
      session: session ?? undefined,
    });
  });

  return getTaskById(context, String(task._id));
}

export async function updateTaskStatus(
  context: TenantContext,
  taskId: string,
  input: TaskStatusUpdateInput
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.update");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  assertTaskExecutionAccess(context, task);

  const canManageOrCancel =
    hasPermission(context.permissions, "tasks.assign") ||
    hasPermission(context.permissions, "tasks.verify");
  if (input.status === "cancelled" && !canManageOrCancel) {
    throw new ForbiddenError("Only supervisors or managers can cancel tasks");
  }

  const prevStatus = task.status;
  if (input.status !== prevStatus) {
    const allowed = TASK_ALLOWED_TRANSITIONS[prevStatus] ?? [];
    if (!allowed.includes(input.status)) {
      throw new ConflictError(
        `Invalid status transition from "${prevStatus}" to "${input.status}"`
      );
    }
  }

  const actorName = await resolveActorName(context.userId);
  const now = new Date();

  await withTransaction(async (session) => {
    task.status = input.status;
    if (input.checklistItems !== undefined) {
      task.checklistItems = input.checklistItems;
    }
    if (input.actualDurationHours !== undefined) {
      task.actualDurationHours = input.actualDurationHours;
    }

    if (input.status === "in_progress" && !task.startedAt) {
      task.startedAt = now;
    }

    if (input.status === "completed") {
      if (!task.startedAt) task.startedAt = now;
      task.completedAt = now;
      task.completionRecord = {
        summary:
          input.completionRecord?.summary ||
          task.completionRecord?.summary ||
          null,
        workerNotes:
          input.completionRecord?.workerNotes ||
          task.completionRecord?.workerNotes ||
          null,
        problemsEncountered:
          input.completionRecord?.problemsEncountered ??
          task.completionRecord?.problemsEncountered ??
          null,
        materialsUsed:
          input.completionRecord?.materialsUsed ??
          task.completionRecord?.materialsUsed ??
          null,
        weatherNotes:
          input.completionRecord?.weatherNotes ??
          task.completionRecord?.weatherNotes ??
          null,
        activityDetails:
          input.completionRecord?.activityDetails ??
          task.completionRecord?.activityDetails ??
          {},
        submittedAt: now,
        submittedByUserId: new Types.ObjectId(context.userId),
      };
    }

    task.updatedBy = new Types.ObjectId(context.userId);
    await task.save(session ? { session } : undefined);

    const historyEvent: TaskHistoryEventType =
      input.status === "completed"
        ? "submitted_for_verification"
        : input.status === "cancelled"
          ? "cancelled"
          : "status_changed";

    await appendTaskHistory({
      organizationId: context.organizationId,
      taskId: task._id,
      eventType: historyEvent,
      fromStatus: prevStatus,
      toStatus: input.status,
      actorUserId: context.userId,
      actorName,
      comment:
        input.comment ||
        (input.status === "completed"
          ? input.completionRecord?.summary ||
            "Submitted completed work for supervisor verification"
          : `Status updated from ${prevStatus} to ${input.status}`),
      session: session ?? undefined,
    });

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "task.status_change",
      resourceType: "task",
      resourceId: String(task._id),
      metadata: { fromStatus: prevStatus, toStatus: input.status },
      session: session ?? undefined,
    });

    if (input.status === "completed" && task.cultivationCycleId) {
      await syncLinkedCultivationActivity({
        context,
        task,
        actorName,
        session,
      });
    }
  });

  return getTaskById(context, String(task._id));
}

export async function verifyTask(
  context: TenantContext,
  taskId: string,
  input: TaskVerifyInput
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.verify");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  if (task.status !== "completed") {
    throw new ConflictError(
      `Only tasks in "completed" status awaiting review can be verified or rejected (current: "${task.status}")`
    );
  }

  const actorName = await resolveActorName(context.userId);
  const now = new Date();
  const nextStatus: TaskStatus =
    input.decision === "approved" ? "verified" : "rejected";

  await withTransaction(async (session) => {
    task.status = nextStatus;
    if (nextStatus === "verified") {
      task.verifiedAt = now;
    }
    task.verificationRecord = {
      decision: input.decision,
      supervisorNotes: input.supervisorNotes || null,
      rejectionReason:
        input.decision === "rejected" ? input.rejectionReason || null : null,
      reviewedByUserId: new Types.ObjectId(context.userId),
      reviewedByName: actorName,
      reviewedAt: now,
    };
    task.updatedBy = new Types.ObjectId(context.userId);
    await task.save(session ? { session } : undefined);

    await appendTaskHistory({
      organizationId: context.organizationId,
      taskId: task._id,
      eventType: nextStatus === "verified" ? "verified" : "rejected",
      fromStatus: "completed",
      toStatus: nextStatus,
      actorUserId: context.userId,
      actorName,
      comment:
        nextStatus === "verified"
          ? input.supervisorNotes || "Verified and approved field work"
          : `Rejected: ${input.rejectionReason ?? "Incomplete work"}`,
      metadata: { decision: input.decision },
      session: session ?? undefined,
    });

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: nextStatus === "verified" ? "task.verify" : "task.reject",
      resourceType: "task",
      resourceId: String(task._id),
      metadata: {
        decision: input.decision,
        rejectionReason: input.rejectionReason ?? null,
      },
      session: session ?? undefined,
    });

    if (nextStatus === "verified" && task.cultivationCycleId) {
      await syncLinkedCultivationActivity({
        context,
        task,
        actorName,
        session,
      });
    }
  });

  return getTaskById(context, String(task._id));
}

export async function addTaskAttachment(
  context: TenantContext,
  taskId: string,
  input: TaskAttachmentPayloadInput
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.update");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  assertTaskExecutionAccess(context, task);

  const actorName = await resolveActorName(context.userId);

  task.attachments.push({
    url: input.url,
    key: input.key,
    provider: input.provider,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes ?? null,
    originalFilename: input.originalFilename ?? null,
    attachmentType: input.attachmentType,
    caption: input.caption ?? null,
    uploadedByUserId: new Types.ObjectId(context.userId),
    uploadedByName: actorName,
    uploadedAt: new Date(),
  });
  task.updatedBy = new Types.ObjectId(context.userId);
  await task.save();

  await appendTaskHistory({
    organizationId: context.organizationId,
    taskId: task._id,
    eventType: "attachment_added",
    fromStatus: task.status,
    toStatus: task.status,
    actorUserId: context.userId,
    actorName,
    comment: `Uploaded ${input.attachmentType}: ${input.originalFilename ?? input.key}`,
  });

  return getTaskById(context, String(task._id));
}

export async function removeTaskAttachment(
  context: TenantContext,
  taskId: string,
  attachmentId: string
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.update");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  assertTaskExecutionAccess(context, task);

  const beforeLen = task.attachments.length;
  task.attachments = task.attachments.filter(
    (att) => String(att._id) !== attachmentId
  );
  if (task.attachments.length === beforeLen) {
    throw new NotFoundError("Attachment not found on task");
  }

  const actorName = await resolveActorName(context.userId);
  task.updatedBy = new Types.ObjectId(context.userId);
  await task.save();

  await appendTaskHistory({
    organizationId: context.organizationId,
    taskId: task._id,
    eventType: "attachment_removed",
    fromStatus: task.status,
    toStatus: task.status,
    actorUserId: context.userId,
    actorName,
    comment: "Removed task attachment",
  });

  return getTaskById(context, String(task._id));
}

export async function reportTaskProblem(
  context: TenantContext,
  taskId: string,
  input: TaskProblemReportInput
): Promise<FieldTaskDTO> {
  assertPermission(context.permissions, "tasks.update");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  assertTaskExecutionAccess(context, task);

  const actorName = await resolveActorName(context.userId);

  task.problemReports.push({
    reportedByUserId: new Types.ObjectId(context.userId),
    reportedByName: actorName,
    severity: input.severity,
    description: input.description.trim(),
    resolved: false,
    reportedAt: new Date(),
  });
  task.updatedBy = new Types.ObjectId(context.userId);
  await task.save();

  await appendTaskHistory({
    organizationId: context.organizationId,
    taskId: task._id,
    eventType: "problem_reported",
    fromStatus: task.status,
    toStatus: task.status,
    actorUserId: context.userId,
    actorName,
    comment: `Reported ${input.severity} issue: ${input.description.trim()}`,
    metadata: { severity: input.severity },
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "task.problem_report",
    resourceType: "task",
    resourceId: String(task._id),
    metadata: { severity: input.severity },
  });

  return getTaskById(context, String(task._id));
}

export async function deleteTask(
  context: TenantContext,
  taskId: string
): Promise<void> {
  assertPermission(context.permissions, "tasks.delete");
  await connectToDatabase();

  const task = await requireTenantTask(context.organizationId, taskId);
  if (task.status === "verified") {
    throw new ConflictError("Verified operational tasks cannot be deleted");
  }
  if (task.status === "in_progress") {
    throw new ConflictError(
      "Cancel an in-progress task before deleting it"
    );
  }

  task.deletedAt = new Date();
  task.updatedBy = new Types.ObjectId(context.userId);
  await task.save();

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "task.delete",
    resourceType: "task",
    resourceId: String(task._id),
    metadata: { code: task.code },
  });
}

// ============================================================================
// Task History & Dashboard Analytics
// ============================================================================

export async function listTaskHistory(
  context: TenantContext,
  params: Partial<PaginationParams> & {
    taskId?: string;
    eventType?: TaskHistoryEventType;
  } = {}
): Promise<PaginatedResult<TaskHistoryDTO>> {
  assertPermission(context.permissions, "tasks.view");
  await connectToDatabase();

  const normalized = normalizePagination(params, ["occurredAt", "createdAt"]);
  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );

  if (params.taskId) {
    await requireTenantTask(context.organizationId, params.taskId);
    filter.taskId = new Types.ObjectId(params.taskId);
  }
  if (params.eventType) {
    filter.eventType = params.eventType;
  }
  if (params.search) {
    const escaped = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { actorName: { $regex: escaped, $options: "i" } },
      { comment: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, totalItems] = await Promise.all([
    TaskHistoryModel.find(filter)
      .sort({ occurredAt: -1 })
      .skip(normalized.skip)
      .limit(normalized.limit)
      .lean(),
    TaskHistoryModel.countDocuments(filter),
  ]);

  if (docs.length === 0) {
    return {
      items: [],
      meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
    };
  }

  const taskIds = Array.from(new Set(docs.map((d) => d.taskId)));
  const tasks = await FieldTaskModel.find({
    _id: { $in: taskIds },
    organizationId: new Types.ObjectId(context.organizationId),
  })
    .select("title code")
    .lean();
  const taskMap = new Map(
    tasks.map((t) => [String(t._id), { title: t.title, code: t.code }])
  );

  return {
    items: docs.map((d: TaskHistoryDocument) => {
      const tInfo = taskMap.get(String(d.taskId));
      return {
        id: String(d._id),
        taskId: String(d.taskId),
        taskCode: tInfo?.code ?? "—",
        taskTitle: tInfo?.title ?? "Field Task",
        eventType: d.eventType,
        fromStatus: d.fromStatus ?? null,
        toStatus: d.toStatus ?? null,
        actorName: d.actorName,
        comment: d.comment ?? null,
        metadata: (d.metadata as Record<string, unknown>) ?? {},
        occurredAt: d.occurredAt.toISOString(),
      };
    }),
    meta: buildPaginationMeta(normalized.page, normalized.limit, totalItems),
  };
}

export async function getTaskDashboardStats(
  context: TenantContext
): Promise<TaskDashboardStats> {
  assertPermission(context.permissions, "tasks.view");
  await connectToDatabase();

  const tasks = await FieldTaskModel.find(
    withTenantFilter(context.organizationId)
  ).lean();

  const nowMs = Date.now();
  const statusMap = new Map<string, number>();
  const priorityMap = new Map<string, number>();
  const categoryMap = new Map<string, number>();

  const workerMap = new Map<
    string,
    {
      name: string;
      assigned: number;
      inProgress: number;
      completed: number;
      verified: number;
      rejected: number;
      overdue: number;
      onTimeVerified: number;
    }
  >();

  let overdueCount = 0;
  let totalAttachments = 0;
  let openProblemsCount = 0;

  for (const t of tasks) {
    statusMap.set(t.status, (statusMap.get(t.status) ?? 0) + 1);
    priorityMap.set(t.priority, (priorityMap.get(t.priority) ?? 0) + 1);
    categoryMap.set(t.category, (categoryMap.get(t.category) ?? 0) + 1);

    const terminalOrDone =
      t.status === "completed" ||
      t.status === "verified" ||
      t.status === "cancelled";
    const isOverdue = !terminalOrDone && t.dueDate.getTime() < nowMs;
    if (isOverdue) overdueCount += 1;

    totalAttachments += t.attachments?.length ?? 0;
    openProblemsCount +=
      t.problemReports?.filter((p) => !p.resolved).length ?? 0;

    if (t.assigneeUserId) {
      const uid = String(t.assigneeUserId);
      const entry = workerMap.get(uid) ?? {
        name: t.assigneeName ?? "Worker",
        assigned: 0,
        inProgress: 0,
        completed: 0,
        verified: 0,
        rejected: 0,
        overdue: 0,
        onTimeVerified: 0,
      };
      if (t.status === "assigned") entry.assigned += 1;
      if (t.status === "in_progress") entry.inProgress += 1;
      if (t.status === "completed") entry.completed += 1;
      if (t.status === "verified") {
        entry.verified += 1;
        if (!t.completedAt || t.completedAt.getTime() <= t.dueDate.getTime()) {
          entry.onTimeVerified += 1;
        }
      }
      if (t.status === "rejected") entry.rejected += 1;
      if (isOverdue) entry.overdue += 1;
      workerMap.set(uid, entry);
    }
  }

  return {
    totalTasks: tasks.length,
    draftCount: statusMap.get("draft") ?? 0,
    pendingCount: statusMap.get("pending") ?? 0,
    assignedCount: statusMap.get("assigned") ?? 0,
    inProgressCount: statusMap.get("in_progress") ?? 0,
    completedCount: statusMap.get("completed") ?? 0,
    verifiedCount: statusMap.get("verified") ?? 0,
    rejectedCount: statusMap.get("rejected") ?? 0,
    cancelledCount: statusMap.get("cancelled") ?? 0,
    overdueCount,
    totalAttachments,
    openProblemsCount,
    byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
    byPriority: Array.from(priorityMap.entries()).map(([priority, count]) => ({
      priority,
      count,
    })),
    byCategory: Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    })),
    teamProductivity: Array.from(workerMap.entries()).map(([userId, w]) => ({
      userId,
      name: w.name,
      assigned: w.assigned,
      inProgress: w.inProgress,
      completed: w.completed,
      verified: w.verified,
      rejected: w.rejected,
      overdue: w.overdue,
      onTimeVerifiedRate:
        w.verified > 0 ? Math.round((w.onTimeVerified / w.verified) * 100) : 0,
    })),
  };
}

export interface TaskTeamMemberOption {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  roleName: string;
}

export async function listTaskTeamMembers(
  context: TenantContext
): Promise<TaskTeamMemberOption[]> {
  assertAnyPermission(context.permissions, [
    "tasks.view",
    "tasks.create",
    "tasks.assign",
  ]);
  await connectToDatabase();

  const memberships = await MembershipModel.find(
    withTenantFilter(context.organizationId, { status: "active" as const })
  ).lean();

  if (memberships.length === 0) return [];

  const userIds = memberships.map((m) => m.userId);
  const roleIds = memberships.map((m) => m.roleId);
  const { RoleModel } = await import(
    "@/modules/organizations/models/role.model"
  );

  const [users, roles] = await Promise.all([
    UserModel.find({ _id: { $in: userIds }, deletedAt: null })
      .select("name email")
      .lean(),
    RoleModel.find({
      _id: { $in: roleIds },
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    })
      .select("name")
      .lean(),
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const roleMap = new Map(roles.map((r) => [String(r._id), r.name]));

  const items: TaskTeamMemberOption[] = [];
  for (const m of memberships) {
    const user = userMap.get(String(m.userId));
    if (!user) continue;
    items.push({
      membershipId: String(m._id),
      userId: String(user._id),
      name: user.name,
      email: user.email,
      roleName: roleMap.get(String(m.roleId)) ?? "Member",
    });
  }

  return items.sort((a, b) => a.name.localeCompare(b.name));
}
