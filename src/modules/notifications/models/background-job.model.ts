import { Schema } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  BACKGROUND_JOB_STATUSES,
  BACKGROUND_JOB_TYPES,
  type BackgroundJobStatus,
  type BackgroundJobType,
} from "../constants/notifications.constants";

/**
 * Persistent MongoDB-backed job queue and scheduler state.
 * Jobs are claimed atomically via findOneAndUpdate ("queued" -> "running")
 * so concurrent cron/worker runners never execute the same job twice.
 */
export interface BackgroundJobDocument extends TenantDocumentFields {
  jobType: BackgroundJobType;
  status: BackgroundJobStatus;
  scheduledFor: Date;
  startedAt?: Date | null;
  completedAt?: Date | null;
  attempts: number;
  maxAttempts: number;
  lockedBy?: string | null;
  lockedAt?: Date | null;
  payload: Record<string, unknown>;
  resultSummary?: string | null;
  lastError?: string | null;
  dedupeKey?: string | null;
}

const backgroundJobSchema = createTenantSchema<BackgroundJobDocument>(
  {
    jobType: {
      type: String,
      enum: [...BACKGROUND_JOB_TYPES],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: [...BACKGROUND_JOB_STATUSES],
      default: "queued",
      index: true,
    },
    scheduledFor: { type: Date, required: true, default: Date.now, index: true },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1 },
    lockedBy: { type: String, trim: true, maxlength: 120, default: null },
    lockedAt: { type: Date, default: null },
    payload: { type: Schema.Types.Mixed, default: {} },
    resultSummary: { type: String, trim: true, maxlength: 600, default: null },
    lastError: { type: String, trim: true, maxlength: 1000, default: null },
    dedupeKey: { type: String, trim: true, maxlength: 180, default: null },
  },
  {
    indexes: [
      { fields: { status: 1, scheduledFor: 1 } },
      { fields: { organizationId: 1, jobType: 1, createdAt: -1 } },
      {
        fields: { organizationId: 1, dedupeKey: 1 },
        options: {
          unique: true,
          partialFilterExpression: {
            deletedAt: null,
            dedupeKey: { $type: "string" },
            status: "queued",
          },
        },
      },
    ],
  }
);

export const BackgroundJobModel = getOrCreateModel<BackgroundJobDocument>(
  "BackgroundJob",
  backgroundJobSchema
);
