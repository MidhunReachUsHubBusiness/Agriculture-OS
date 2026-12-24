import { Schema, type Types } from "mongoose";
import {
  createTenantSchema,
  getOrCreateModel,
  type TenantDocumentFields,
} from "@/lib/db/base-schema";

export interface NotificationPreferenceDocument extends TenantDocumentFields {
  userId: Types.ObjectId;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  categoryOverrides: Record<string, boolean>;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}

const notificationPreferenceSchema =
  createTenantSchema<NotificationPreferenceDocument>(
    {
      userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      inAppEnabled: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: false },
      whatsappEnabled: { type: Boolean, default: false },
      smsEnabled: { type: Boolean, default: false },
      categoryOverrides: { type: Schema.Types.Mixed, default: {} },
      quietHoursStart: { type: String, trim: true, maxlength: 10, default: null },
      quietHoursEnd: { type: String, trim: true, maxlength: 10, default: null },
    },
    {
      indexes: [
        {
          fields: { organizationId: 1, userId: 1 },
          options: { unique: true, partialFilterExpression: { deletedAt: null } },
        },
      ],
    }
  );

export const NotificationPreferenceModel =
  getOrCreateModel<NotificationPreferenceDocument>(
    "NotificationPreference",
    notificationPreferenceSchema
  );
