import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import {
  CULTIVATION_STAGE_STATUSES,
  type CultivationStageStatus,
} from "../constants/cultivation.constants";

export interface StageChecklistItem {
  label: string;
  completed: boolean;
}

export interface CultivationStageDocument extends TenantDocumentFields {
  cultivationCycleId: Types.ObjectId;
  order: number;
  stageKey: string;
  name: string;
  description?: string | null;
  status: CultivationStageStatus;
  isRequired: boolean;
  plannedStartDate?: Date | null;
  plannedEndDate?: Date | null;
  actualStartDate?: Date | null;
  actualEndDate?: Date | null;
  checklistItems: StageChecklistItem[];
  notes?: string | null;
}

const cultivationStageSchema = createTenantSchema<CultivationStageDocument>(
  {
    cultivationCycleId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationCycle",
      required: true,
      index: true,
    },
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    stageKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: null,
    },
    status: {
      type: String,
      enum: [...CULTIVATION_STAGE_STATUSES],
      default: "pending",
      index: true,
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
    plannedStartDate: { type: Date, default: null },
    plannedEndDate: { type: Date, default: null },
    actualStartDate: { type: Date, default: null },
    actualEndDate: { type: Date, default: null },
    checklistItems: {
      type: [
        {
          _id: false,
          label: { type: String, required: true, trim: true, maxlength: 200 },
          completed: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
  },
  {
    indexes: [
      { fields: { organizationId: 1, cultivationCycleId: 1, order: 1 } },
      { fields: { organizationId: 1, cultivationCycleId: 1, status: 1 } },
    ],
  }
);

export const CultivationStageModel =
  getOrCreateModel<CultivationStageDocument>(
    "CultivationStage",
    cultivationStageSchema
  );
