import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  TASK_HISTORY_EVENTS,
  TASK_STATUSES,
  type TaskHistoryEventType,
  type TaskStatus,
} from "../constants/task.constants";

export interface TaskHistoryDocument extends TenantDocumentFields {
  taskId: Types.ObjectId;
  eventType: TaskHistoryEventType;
  fromStatus?: TaskStatus | null;
  toStatus?: TaskStatus | null;
  fromAssigneeUserId?: Types.ObjectId | null;
  toAssigneeUserId?: Types.ObjectId | null;
  actorUserId: Types.ObjectId;
  actorName: string;
  comment?: string | null;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

const taskHistorySchema = createTenantSchema<TaskHistoryDocument>(
  {
    taskId: {
      type: Schema.Types.ObjectId,
      ref: "FieldTask",
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: [...TASK_HISTORY_EVENTS],
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
      enum: [...TASK_STATUSES, null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: [...TASK_STATUSES, null],
      default: null,
    },
    fromAssigneeUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    toAssigneeUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: null,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
  },
  {
    indexes: [
      { fields: { organizationId: 1, taskId: 1, occurredAt: -1 } },
      { fields: { organizationId: 1, eventType: 1, occurredAt: -1 } },
    ],
  }
);

export const TaskHistoryModel = getOrCreateModel<TaskHistoryDocument>(
  "TaskHistory",
  taskHistorySchema
);
