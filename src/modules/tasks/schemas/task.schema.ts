import { z } from "zod";
import {
  nonEmptyStringSchema,
  objectIdSchema,
  optionalNotesSchema,
  paginationQuerySchema,
} from "@/lib/validations/common";
import { DISEASE_SEVERITIES } from "@/modules/cultivation/constants/cultivation.constants";
import {
  TASK_CATEGORIES,
  TASK_HISTORY_EVENTS,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "../constants/task.constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().or(z.literal(""));

const optionalObjectId = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  objectIdSchema.nullable().optional()
);

const optionalDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.date().nullable().optional()
);

const optionalNum = (min: number, max = 1_000_000_000) =>
  z.preprocess(
    (v) =>
      v === "" || v === null || v === undefined || Number.isNaN(v)
        ? null
        : Number(v),
    z.number().finite().min(min).max(max).nullable().optional()
  );

export const taskChecklistItemSchema = z.object({
  label: nonEmptyStringSchema("Checklist item", 200),
  completed: z.boolean().default(false),
});

export const taskActivityDetailsSchema = z
  .object({
    seedQuantityKg: optionalNum(0),
    plantCount: optionalNum(0),
    spacingNotes: optionalText(200),
    productName: optionalText(140),
    activeIngredient: optionalText(140),
    dosage: optionalNum(0),
    dosageUnit: optionalText(40),
    applicationMethod: optionalText(100),
    targetPestOrDeficiency: optionalText(160),
    waterVolumeLiters: optionalNum(0),
    durationMinutes: optionalNum(0),
    irrigationMethod: optionalText(80),
    averageHeightCm: optionalNum(0),
    plantDensityPerSqm: optionalNum(0),
    healthScore: optionalNum(1, 10),
    severity: z.enum(DISEASE_SEVERITIES).nullable().optional(),
    affectedAreaPercent: optionalNum(0, 100),
    symptoms: optionalText(500),
    correctiveAction: optionalText(500),
  })
  .default({});

export const createTaskPayloadSchema = z
  .object({
    title: nonEmptyStringSchema("Task title", 180),
    code: z
      .string()
      .trim()
      .min(2, "Task code must be at least 2 characters")
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/, "Code may contain letters, numbers, - and _")
      .transform((s) => s.toUpperCase()),
    description: optionalText(3000),
    category: z.enum(TASK_CATEGORIES).default("other"),
    priority: z.enum(TASK_PRIORITIES).default("medium"),
    initialMode: z.enum(["draft", "publish"]).default("publish"),
    farmId: optionalObjectId,
    plotId: optionalObjectId,
    cultivationCycleId: optionalObjectId,
    cultivationStageId: optionalObjectId,
    assigneeMembershipId: optionalObjectId,
    supervisorMembershipId: optionalObjectId,
    dueDate: z.coerce.date(),
    scheduledStartAt: optionalDate,
    estimatedDurationHours: optionalNum(0.1, 10000),
    checklistItems: z.array(taskChecklistItemSchema).default([]),
    notes: optionalNotesSchema,
  })
  .refine(
    (data) =>
      !data.scheduledStartAt ||
      data.dueDate.getTime() >= data.scheduledStartAt.getTime(),
    {
      message: "Due date must be on or after scheduled start date",
      path: ["dueDate"],
    }
  );

export const updateTaskPayloadSchema = z
  .object({
    title: nonEmptyStringSchema("Task title", 180),
    description: optionalText(3000),
    category: z.enum(TASK_CATEGORIES),
    priority: z.enum(TASK_PRIORITIES),
    farmId: optionalObjectId,
    plotId: optionalObjectId,
    cultivationCycleId: optionalObjectId,
    cultivationStageId: optionalObjectId,
    supervisorMembershipId: optionalObjectId,
    dueDate: z.coerce.date(),
    scheduledStartAt: optionalDate,
    estimatedDurationHours: optionalNum(0.1, 10000),
    checklistItems: z.array(taskChecklistItemSchema).default([]),
    notes: optionalNotesSchema,
  })
  .refine(
    (data) =>
      !data.scheduledStartAt ||
      data.dueDate.getTime() >= data.scheduledStartAt.getTime(),
    {
      message: "Due date must be on or after scheduled start date",
      path: ["dueDate"],
    }
  );

export const taskAssignSchema = z.object({
  assigneeMembershipId: optionalObjectId,
  supervisorMembershipId: optionalObjectId,
  dueDate: optionalDate,
  comment: optionalText(500),
});

export const taskStatusUpdateSchema = z
  .object({
    status: z.enum(["pending", "assigned", "in_progress", "completed", "cancelled"]),
    checklistItems: z.array(taskChecklistItemSchema).optional(),
    actualDurationHours: optionalNum(0, 10000),
    completionRecord: z
      .object({
        summary: optionalText(1500),
        workerNotes: optionalText(2000),
        problemsEncountered: optionalText(1500),
        materialsUsed: optionalText(500),
        weatherNotes: optionalText(400),
        activityDetails: taskActivityDetailsSchema.optional(),
      })
      .optional(),
    comment: optionalText(500),
  })
  .refine(
    (data) =>
      data.status !== "completed" ||
      Boolean(
        data.completionRecord?.summary?.trim() ||
          data.completionRecord?.workerNotes?.trim()
      ),
    {
      message:
        "Submit a completion summary or worker notes when marking a task completed",
      path: ["completionRecord", "summary"],
    }
  );

export const taskVerifySchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    supervisorNotes: optionalText(1500),
    rejectionReason: optionalText(1000),
  })
  .refine(
    (data) =>
      data.decision !== "rejected" || Boolean(data.rejectionReason?.trim()),
    {
      message: "Rejection reason is required when rejecting completed work",
      path: ["rejectionReason"],
    }
  );

export const taskAttachmentPayloadSchema = z.object({
  url: z.string().trim().url("Valid attachment URL is required").max(1200),
  key: z.string().trim().min(1).max(600),
  provider: z.enum(["s3", "cloudinary", "external"]),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: optionalNum(0, 100 * 1024 * 1024),
  originalFilename: optionalText(260),
  attachmentType: z.enum(["photo", "document"]).default("photo"),
  caption: optionalText(300),
});

export const taskProblemReportSchema = z.object({
  severity: z.enum(DISEASE_SEVERITIES).default("moderate"),
  description: nonEmptyStringSchema("Problem description", 1500),
});

export const taskListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  category: z.enum(TASK_CATEGORIES).optional(),
  farmId: objectIdSchema.optional(),
  plotId: objectIdSchema.optional(),
  cultivationCycleId: objectIdSchema.optional(),
  assigneeUserId: objectIdSchema.optional(),
  scope: z.enum(["all", "my", "team", "pending_review"]).optional(),
  dueFrom: optionalDate,
  dueTo: optionalDate,
});

export const taskHistoryQuerySchema = paginationQuerySchema.extend({
  taskId: objectIdSchema.optional(),
  eventType: z.enum(TASK_HISTORY_EVENTS).optional(),
});

export type CreateTaskPayloadInput = z.infer<typeof createTaskPayloadSchema>;
export type UpdateTaskPayloadInput = z.infer<typeof updateTaskPayloadSchema>;
export type TaskAssignInput = z.infer<typeof taskAssignSchema>;
export type TaskStatusUpdateInput = z.infer<typeof taskStatusUpdateSchema>;
export type TaskVerifyInput = z.infer<typeof taskVerifySchema>;
export type TaskAttachmentPayloadInput = z.infer<
  typeof taskAttachmentPayloadSchema
>;
export type TaskProblemReportInput = z.infer<typeof taskProblemReportSchema>;
