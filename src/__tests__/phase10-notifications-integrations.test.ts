import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";

vi.mock("server-only", () => ({}));

import type { TenantContext } from "@/lib/auth/tenant-context";
import * as dbModule from "@/lib/db";
import {
  isEmailConfigured,
  isSmsConfigured,
  isWeatherConfigured,
  isWhatsAppConfigured,
} from "@/lib/env";
import { ForbiddenError } from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import * as auditService from "@/modules/auth/services/audit.service";
import { IntegrationConfigModel } from "@/modules/integrations/models/integration-config.model";
import { upsertIntegrationConfig } from "@/modules/integrations/services/integration.service";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import { BackgroundJobModel } from "@/modules/notifications/models/background-job.model";
import { NotificationPreferenceModel } from "@/modules/notifications/models/notification-preference.model";
import { NotificationModel } from "@/modules/notifications/models/notification.model";
import { runDueBackgroundJobs } from "@/modules/notifications/services/job-worker.service";
import { dispatchNotification } from "@/modules/notifications/services/notification.service";
import { MembershipModel } from "@/modules/organizations/models/membership.model";

function makeQueryMock<T>(value: T) {
  const query = {
    select: () => query,
    sort: () => query,
    skip: () => query,
    limit: () => query,
    lean: async () => value,
  };
  return query;
}

const ORG_ID = new Types.ObjectId().toHexString();
const USER_ID = new Types.ObjectId().toHexString();

const adminContext: TenantContext = {
  userId: USER_ID,
  organizationId: ORG_ID,
  roleId: new Types.ObjectId().toHexString(),
  roleName: "Organization Owner",
  permissions: ["organization.view", "organization.manage"],
};

const viewerContext: TenantContext = {
  ...adminContext,
  roleName: "Field Worker",
  permissions: ["organization.view"],
};

describe("Phase 10 — Notifications, Integrations & Scheduled Jobs", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    vi.spyOn(dbModule, "connectToDatabase").mockResolvedValue(
      {} as Awaited<ReturnType<typeof dbModule.connectToDatabase>>
    );
    vi.spyOn(auditService, "recordAuditLog").mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...savedEnv };
  });

  describe("Environment credential helpers", () => {
    it("returns false when providers are disabled or missing credentials", () => {
      process.env.EMAIL_PROVIDER = "disabled";
      process.env.WHATSAPP_PROVIDER = "disabled";
      process.env.SMS_PROVIDER = "disabled";
      process.env.WEATHER_PROVIDER = "disabled";
      delete process.env.RESEND_API_KEY;
      delete process.env.WHATSAPP_ACCESS_TOKEN;
      delete process.env.TWILIO_ACCOUNT_SID;
      delete process.env.WEATHER_API_KEY;

      expect(isEmailConfigured()).toBe(false);
      expect(isWhatsAppConfigured()).toBe(false);
      expect(isSmsConfigured()).toBe(false);
      expect(isWeatherConfigured()).toBe(false);
    });

    it("returns true when each provider has its required env vars", () => {
      process.env.EMAIL_PROVIDER = "resend";
      process.env.RESEND_API_KEY = "re_test_123";
      process.env.EMAIL_FROM = "alerts@farm.test";

      process.env.WHATSAPP_PROVIDER = "meta_cloud";
      process.env.WHATSAPP_PHONE_NUMBER_ID = "12345";
      process.env.WHATSAPP_ACCESS_TOKEN = "wa_token_123";

      process.env.SMS_PROVIDER = "twilio";
      process.env.TWILIO_ACCOUNT_SID = "AC123";
      process.env.TWILIO_AUTH_TOKEN = "auth_123";
      process.env.TWILIO_FROM_NUMBER = "+15550001111";

      process.env.WEATHER_PROVIDER = "openweather";
      process.env.WEATHER_API_KEY = "owm_123";

      expect(isEmailConfigured()).toBe(true);
      expect(isWhatsAppConfigured()).toBe(true);
      expect(isSmsConfigured()).toBe(true);
      expect(isWeatherConfigured()).toBe(true);
    });
  });

  describe("dispatchNotification", () => {
    it("skips duplicate notifications matching dedupeKey within tenant", async () => {
      vi.spyOn(NotificationModel, "findOne").mockReturnValue(
        makeQueryMock({ _id: new Types.ObjectId() }) as never
      );
      const createSpy = vi.spyOn(NotificationModel, "create");

      const res = await dispatchNotification({
        organizationId: ORG_ID,
        recipientUserId: USER_ID,
        category: "low_inventory",
        title: "Low stock",
        message: "Urea is low",
        dedupeKey: "low-stock:2026-12-24",
      });

      expect(res.created).toBe(false);
      expect(createSpy).not.toHaveBeenCalled();
    });

    it("honors user categoryOverrides opt-out", async () => {
      vi.spyOn(NotificationModel, "findOne").mockReturnValue(
        makeQueryMock(null) as never
      );
      vi.spyOn(NotificationPreferenceModel, "findOne").mockReturnValue(
        makeQueryMock({
          inAppEnabled: true,
          emailEnabled: true,
          whatsappEnabled: false,
          smsEnabled: false,
          categoryOverrides: { irrigation_reminder: false },
          quietHoursStart: null,
          quietHoursEnd: null,
        }) as never
      );
      const createSpy = vi.spyOn(NotificationModel, "create");

      const res = await dispatchNotification({
        organizationId: ORG_ID,
        recipientUserId: USER_ID,
        category: "irrigation_reminder",
        title: "Irrigation due",
        message: "Plot A needs watering",
      });

      expect(res.created).toBe(false);
      expect(createSpy).not.toHaveBeenCalled();
    });

    it("records graceful skipped delivery status when external providers are disabled", async () => {
      process.env.EMAIL_PROVIDER = "disabled";
      vi.spyOn(NotificationModel, "findOne").mockReturnValue(
        makeQueryMock(null) as never
      );
      vi.spyOn(NotificationPreferenceModel, "findOne").mockReturnValue(
        makeQueryMock({
          inAppEnabled: true,
          emailEnabled: true,
          whatsappEnabled: false,
          smsEnabled: false,
          categoryOverrides: {},
          quietHoursStart: null,
          quietHoursEnd: null,
        }) as never
      );
      vi.spyOn(UserModel, "findById").mockReturnValue(
        makeQueryMock({ email: "user@farm.test", phone: null }) as never
      );

      let capturedDoc: Record<string, unknown> | null = null;
      vi.spyOn(NotificationModel, "create").mockImplementation((async (
        payload: Record<string, unknown>
      ) => {
        capturedDoc = payload;
        return {
          _id: new Types.ObjectId(),
          ...payload,
          createdAt: new Date(),
        };
      }) as never);

      const res = await dispatchNotification({
        organizationId: ORG_ID,
        recipientUserId: USER_ID,
        category: "task_assignment",
        title: "New Task",
        message: "Inspect plot B",
        channels: ["in_app", "email"],
      });

      expect(res.created).toBe(true);
      expect(capturedDoc).not.toBeNull();
      const records = res.notification?.deliveryRecords ?? [];
      expect(records.find((r) => r.channel === "in_app")?.status).toBe("sent");
      expect(records.find((r) => r.channel === "email")?.status).toBe("skipped");
    });
  });

  describe("upsertIntegrationConfig", () => {
    it("blocks users without organization.manage permission", async () => {
      await expect(
        upsertIntegrationConfig(viewerContext, {
          integrationType: "email",
          providerKey: "resend",
          displayName: "Email",
          isEnabled: true,
          config: {},
        })
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("strips secret-like fields before persisting to MongoDB", async () => {
      let persistedSet: Record<string, unknown> = {};
      vi.spyOn(IntegrationConfigModel, "findOneAndUpdate").mockImplementation(
        ((_filter: unknown, update: { $set: Record<string, unknown> }) => {
          persistedSet = update.$set;
          return Promise.resolve({});
        }) as never
      );
      vi.spyOn(IntegrationConfigModel, "find").mockReturnValue(
        makeQueryMock([
          {
            integrationType: "email",
            providerKey: "resend",
            displayName: "Email Notifications",
            isEnabled: true,
            config: { senderName: "AgriCore Alerts" },
            lastTestedAt: null,
            lastTestStatus: null,
            lastTestMessage: null,
          },
        ]) as never
      );

      await upsertIntegrationConfig(adminContext, {
        integrationType: "email",
        providerKey: "resend",
        displayName: "Email Notifications",
        isEnabled: true,
        config: {
          senderName: "AgriCore Alerts",
          apiKey: "re_should_be_stripped",
          authToken: "tok_should_be_stripped",
          clientSecret: "sec_should_be_stripped",
          smtpPassword: "pwd_should_be_stripped",
        },
      });

      const savedConfig = persistedSet.config as Record<string, unknown>;
      expect(savedConfig).toEqual({ senderName: "AgriCore Alerts" });
      expect(savedConfig.apiKey).toBeUndefined();
      expect(savedConfig.authToken).toBeUndefined();
      expect(savedConfig.clientSecret).toBeUndefined();
      expect(savedConfig.smtpPassword).toBeUndefined();
    });
  });

  describe("runDueBackgroundJobs", () => {
    it("claims queued jobs atomically, executes low_stock_alerts and periodic_report, and marks them completed", async () => {
      const save1 = vi.fn().mockResolvedValue(undefined);
      const save2 = vi.fn().mockResolvedValue(undefined);
      const job1 = {
        _id: new Types.ObjectId(),
        organizationId: new Types.ObjectId(ORG_ID),
        jobType: "low_stock_alerts",
        status: "running",
        attempts: 1,
        maxAttempts: 3,
        save: save1,
      };
      const job2 = {
        _id: new Types.ObjectId(),
        organizationId: new Types.ObjectId(ORG_ID),
        jobType: "periodic_report",
        status: "running",
        attempts: 1,
        maxAttempts: 3,
        save: save2,
      };

      const findAndUpdateSpy = vi
        .spyOn(BackgroundJobModel, "findOneAndUpdate")
        .mockResolvedValueOnce(job1 as never)
        .mockResolvedValueOnce(job2 as never)
        .mockResolvedValueOnce(null as never);

      vi.spyOn(MembershipModel, "find").mockReturnValue(
        makeQueryMock([{ userId: new Types.ObjectId(USER_ID) }]) as never
      );
      vi.spyOn(InventoryItemModel, "find").mockReturnValue(
        makeQueryMock([
          {
            _id: new Types.ObjectId(),
            name: "Urea",
            sku: "FERT-01",
            minimumStockLevel: 100,
          },
        ]) as never
      );
      vi.spyOn(InventoryBatchModel, "find").mockReturnValue(
        makeQueryMock([]) as never
      );
      vi.spyOn(NotificationModel, "findOne").mockReturnValue(
        makeQueryMock(null) as never
      );
      vi.spyOn(NotificationPreferenceModel, "findOne").mockReturnValue(
        makeQueryMock({
          inAppEnabled: true,
          emailEnabled: false,
          whatsappEnabled: false,
          smsEnabled: false,
          categoryOverrides: {},
          quietHoursStart: null,
          quietHoursEnd: null,
        }) as never
      );
      vi.spyOn(UserModel, "findById").mockReturnValue(
        makeQueryMock({ email: "admin@farm.test", phone: null }) as never
      );
      vi.spyOn(NotificationModel, "create").mockImplementation((async (
        payload: Record<string, unknown>
      ) => ({
        _id: new Types.ObjectId(),
        ...payload,
        createdAt: new Date(),
      })) as never);

      const result = await runDueBackgroundJobs({
        organizationId: ORG_ID,
        workerId: "test-worker",
        maxJobs: 5,
      });

      expect(findAndUpdateSpy).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ processed: 2, succeeded: 2, failed: 0 });
      expect(job1.status).toBe("completed");
      expect(job2.status).toBe("completed");
      expect(save1).toHaveBeenCalledTimes(1);
      expect(save2).toHaveBeenCalledTimes(1);
    });
  });
});
