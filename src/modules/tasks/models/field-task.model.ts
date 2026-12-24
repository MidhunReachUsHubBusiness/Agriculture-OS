import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";
import { DISEASE_SEVERITIES, type DiseaseSeverity } from "@/modules/cultivation/constants/cultivation.constants";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from "../constants/task.constants";

export interface TaskChecklistItem {
  label: string;
  completed: boolean;
}

export interface TaskAttachmentItem {
  _id?: Types.ObjectId;
  url: string;
  key: string;
  provider: "s3" | "cloudinary" | "external";
  mimeType: string;
  sizeBytes?: number | null;
  originalFilename?: string | null;
  attachmentType: "photo" | "document";
  caption?: string | null;
  uploadedByUserId: Types.ObjectId;
  uploadedByName: string;
  uploadedAt: Date;
}

export interface TaskProblemReportItem {
  _id?: Types.ObjectId;
  reportedByUserId: Types.ObjectId;
  reportedByName: string;
  severity: DiseaseSeverity;
  description: string;
  resolved: boolean;
  reportedAt: Date;
}

export interface TaskActivityDetails {
  seedQuantityKg?: number | null;
  plantCount?: number | null;
  spacingNotes?: string | null;
  productName?: string | null;
  activeIngredient?: string | null;
  dosage?: number | null;
  dosageUnit?: string | null;
  applicationMethod?: string | null;
  targetPestOrDeficiency?: string | null;
  waterVolumeLiters?: number | null;
  durationMinutes?: number | null;
  irrigationMethod?: string | null;
  averageHeightCm?: number | null;
  plantDensityPerSqm?: number | null;
  healthScore?: number | null;
  severity?: DiseaseSeverity | null;
  affectedAreaPercent?: number | null;
  symptoms?: string | null;
  correctiveAction?: string | null;
}

export interface FieldTaskDocument extends TenantDocumentFields {
  title: string;
  code: string;
  description?: string | null;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  farmId?: Types.ObjectId | null;
  plotId?: Types.ObjectId | null;
  cultivationCycleId?: Types.ObjectId | null;
  cultivationStageId?: Types.ObjectId | null;
  linkedCultivationActivityId?: Types.ObjectId | null;
  assigneeMembershipId?: Types.ObjectId | null;
  assigneeUserId?: Types.ObjectId | null;
  assigneeName?: string | null;
  supervisorMembershipId?: Types.ObjectId | null;
  supervisorUserId?: Types.ObjectId | null;
  supervisorName?: string | null;
  assignedAt?: Date | null;
  assignedByUserId?: Types.ObjectId | null;
  dueDate: Date;
  scheduledStartAt?: Date | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  verifiedAt?: Date | null;
  estimatedDurationHours?: number | null;
  actualDurationHours?: number | null;
  checklistItems: TaskChecklistItem[];
  completionRecord: {
    summary?: string | null;
    workerNotes?: string | null;
    problemsEncountered?: string | null;
    materialsUsed?: string | null;
    weatherNotes?: string | null;
    activityDetails?: TaskActivityDetails;
    submittedAt?: Date | null;
    submittedByUserId?: Types.ObjectId | null;
  };
  verificationRecord: {
    decision?: "approved" | "rejected" | null;
    supervisorNotes?: string | null;
    rejectionReason?: string | null;
    reviewedByUserId?: Types.ObjectId | null;
    reviewedByName?: string | null;
    reviewedAt?: Date | null;
  };
  problemReports: TaskProblemReportItem[];
  attachments: TaskAttachmentItem[];
  notes?: string | null;
}

const fieldTaskSchema = createTenantSchema<FieldTaskDocument>(
  {
    title: {
      type: String,
      required: [true, "Task title is required"],
      trim: true,
      maxlength: 180,
    },
    code: {
      type: String,
      required: [true, "Task code is required"],
      trim: true,
      uppercase: true,
      maxlength: 40,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: null,
    },
    category: {
      type: String,
      enum: [...TASK_CATEGORIES],
      default: "other",
      index: true,
    },
    priority: {
      type: String,
      enum: [...TASK_PRIORITIES],
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: [...TASK_STATUSES],
      default: "pending",
      index: true,
    },
    farmId: {
      type: Schema.Types.ObjectId,
      ref: "Farm",
      default: null,
      index: true,
    },
    plotId: {
      type: Schema.Types.ObjectId,
      ref: "Plot",
      default: null,
      index: true,
    },
    cultivationCycleId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationCycle",
      default: null,
      index: true,
    },
    cultivationStageId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationStage",
      default: null,
    },
    linkedCultivationActivityId: {
      type: Schema.Types.ObjectId,
      ref: "CultivationActivity",
      default: null,
    },
    assigneeMembershipId: {
      type: Schema.Types.ObjectId,
      ref: "Membership",
      default: null,
    },
    assigneeUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    assigneeName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: null,
    },
    supervisorMembershipId: {
      type: Schema.Types.ObjectId,
      ref: "Membership",
      default: null,
    },
    supervisorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    supervisorName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: null,
    },
    assignedAt: { type: Date, default: null },
    assignedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    dueDate: {
      type: Date,
      required: [true, "Due date is required"],
      index: true,
    },
    scheduledStartAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    estimatedDurationHours: { type: Number, min: 0, default: null },
    actualDurationHours: { type: Number, min: 0, default: null },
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
    completionRecord: {
      summary: { type: String, trim: true, maxlength: 1500, default: null },
      workerNotes: { type: String, trim: true, maxlength: 2000, default: null },
      problemsEncountered: { type: String, trim: true, maxlength: 1500, default: null },
      materialsUsed: { type: String, trim: true, maxlength: 500, default: null },
      weatherNotes: { type: String, trim: true, maxlength: 400, default: null },
      activityDetails: {
        seedQuantityKg: { type: Number, min: 0, default: null },
        plantCount: { type: Number, min: 0, default: null },
        spacingNotes: { type: String, trim: true, maxlength: 200, default: null },
        productName: { type: String, trim: true, maxlength: 140, default: null },
        activeIngredient: { type: String, trim: true, maxlength: 140, default: null },
        dosage: { type: Number, min: 0, default: null },
        dosageUnit: { type: String, trim: true, maxlength: 40, default: null },
        applicationMethod: { type: String, trim: true, maxlength: 100, default: null },
        targetPestOrDeficiency: { type: String, trim: true, maxlength: 160, default: null },
        waterVolumeLiters: { type: Number, min: 0, default: null },
        durationMinutes: { type: Number, min: 0, default: null },
        irrigationMethod: { type: String, trim: true, maxlength: 80, default: null },
        averageHeightCm: { type: Number, min: 0, default: null },
        plantDensityPerSqm: { type: Number, min: 0, default: null },
        healthScore: { type: Number, min: 1, max: 10, default: null },
        severity: {
          type: String,
          enum: [...DISEASE_SEVERITIES, null],
          default: null,
        },
        affectedAreaPercent: { type: Number, min: 0, max: 100, default: null },
        symptoms: { type: String, trim: true, maxlength: 500, default: null },
        correctiveAction: { type: String, trim: true, maxlength: 500, default: null },
      },
      submittedAt: { type: Date, default: null },
      submittedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
    verificationRecord: {
      decision: {
        type: String,
        enum: ["approved", "rejected", null],
        default: null,
      },
      supervisorNotes: { type: String, trim: true, maxlength: 1500, default: null },
      rejectionReason: { type: String, trim: true, maxlength: 1000, default: null },
      reviewedByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
      reviewedByName: { type: String, trim: true, maxlength: 120, default: null },
      reviewedAt: { type: Date, default: null },
    },
    problemReports: {
      type: [
        {
          reportedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
          reportedByName: { type: String, required: true, trim: true, maxlength: 120 },
          severity: {
            type: String,
            enum: [...DISEASE_SEVERITIES],
            default: "moderate",
          },
          description: { type: String, required: true, trim: true, maxlength: 1500 },
          resolved: { type: Boolean, default: false },
          reportedAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
    attachments: {
      type: [
        {
          url: { type: String, required: true, trim: true, maxlength: 1200 },
          key: { type: String, required: true, trim: true, maxlength: 600 },
          provider: {
            type: String,
            enum: ["s3", "cloudinary", "external"],
            required: true,
          },
          mimeType: { type: String, required: true, trim: true, maxlength: 120 },
          sizeBytes: { type: Number, min: 0, default: null },
          originalFilename: { type: String, trim: true, maxlength: 260, default: null },
          attachmentType: {
            type: String,
            enum: ["photo", "document"],
            default: "photo",
          },
          caption: { type: String, trim: true, maxlength: 300, default: null },
          uploadedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
          uploadedByName: { type: String, required: true, trim: true, maxlength: 120 },
          uploadedAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
  },
  {
    indexes: [
      {
        fields: { organizationId: 1, code: 1 },
        options: {
          unique: true,
          partialFilterExpression: { deletedAt: null },
        },
      },
      { fields: { organizationId: 1, status: 1, priority: 1, dueDate: 1 } },
      { fields: { organizationId: 1, assigneeUserId: 1, status: 1, dueDate: 1 } },
      { fields: { organizationId: 1, farmId: 1, plotId: 1, dueDate: 1 } },
      { fields: { organizationId: 1, cultivationCycleId: 1, status: 1 } },
    ],
  }
);

export const FieldTaskModel = getOrCreateModel<FieldTaskDocument>(
  "FieldTask",
  fieldTaskSchema
);
