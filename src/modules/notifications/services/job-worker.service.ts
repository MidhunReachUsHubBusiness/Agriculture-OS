import { Types } from "mongoose";
import { withTenantFilter } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { HarvestPlanModel } from "@/modules/harvest/models/harvest-plan.model";
import { InventoryBatchModel } from "@/modules/inventory/models/inventory-batch.model";
import { InventoryItemModel } from "@/modules/inventory/models/inventory-item.model";
import { MembershipModel } from "@/modules/organizations/models/membership.model";
import { InvoiceModel } from "@/modules/sales/models/invoice.model";
import { FieldTaskModel } from "@/modules/tasks/models/field-task.model";
import type {
  BackgroundJobStatus,
  BackgroundJobType,
} from "../constants/notifications.constants";
import {
  BackgroundJobModel,
  type BackgroundJobDocument,
} from "../models/background-job.model";
import { dispatchNotification } from "./notification.service";

export interface BackgroundJobDTO {
  id: string;
  jobType: BackgroundJobType;
  status: BackgroundJobStatus;
  scheduledFor: string;
  startedAt: string | null;
  completedAt: string | null;
  attempts: number;
  maxAttempts: number;
  resultSummary: string | null;
  lastError: string | null;
  createdAt: string;
}

function serializeJob(doc: BackgroundJobDocument): BackgroundJobDTO {
  return {
    id: String(doc._id),
    jobType: doc.jobType,
    status: doc.status,
    scheduledFor: doc.scheduledFor.toISOString(),
    startedAt: doc.startedAt ? doc.startedAt.toISOString() : null,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    attempts: doc.attempts,
    maxAttempts: doc.maxAttempts,
    resultSummary: doc.resultSummary ?? null,
    lastError: doc.lastError ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

async function resolveOrgAdminRecipientIds(
  organizationId: string
): Promise<string[]> {
  const members = await MembershipModel.find(
    withTenantFilter(organizationId, { status: "active" as const })
  )
    .select("userId")
    .limit(20)
    .lean();
  return Array.from(new Set(members.map((m) => String(m.userId))));
}

export async function enqueueBackgroundJob(params: {
  organizationId: string;
  jobType: BackgroundJobType;
  scheduledFor?: Date;
  payload?: Record<string, unknown>;
  dedupeKey?: string | null;
  actorUserId?: string;
}): Promise<BackgroundJobDTO> {
  await connectToDatabase();

  if (params.dedupeKey) {
    const existing = await BackgroundJobModel.findOne(
      withTenantFilter(params.organizationId, {
        dedupeKey: params.dedupeKey,
        status: "queued" as const,
      })
    ).lean();
    if (existing) {
      return serializeJob(existing as BackgroundJobDocument);
    }
  }

  const created = await BackgroundJobModel.create({
    organizationId: new Types.ObjectId(params.organizationId),
    jobType: params.jobType,
    status: "queued",
    scheduledFor: params.scheduledFor ?? new Date(),
    attempts: 0,
    maxAttempts: 3,
    payload: params.payload ?? {},
    dedupeKey: params.dedupeKey ?? null,
    createdBy: params.actorUserId
      ? new Types.ObjectId(params.actorUserId)
      : undefined,
  });

  return serializeJob(created);
}

export async function listBackgroundJobs(
  organizationId: string,
  limit = 50
): Promise<BackgroundJobDTO[]> {
  await connectToDatabase();
  const docs = await BackgroundJobModel.find(withTenantFilter(organizationId))
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return (docs as BackgroundJobDocument[]).map(serializeJob);
}

async function executeJob(job: BackgroundJobDocument): Promise<string> {
  const orgId = String(job.organizationId);
  const recipients = await resolveOrgAdminRecipientIds(orgId);
  const dateTag = new Date().toISOString().slice(0, 10);
  let notificationsSent = 0;

  if (job.jobType === "low_stock_alerts") {
    const [items, batches] = await Promise.all([
      InventoryItemModel.find(
        withTenantFilter(orgId, { status: "active" as const })
      )
        .select("name sku minimumStockLevel unit")
        .lean(),
      InventoryBatchModel.find(withTenantFilter(orgId))
        .select("itemId quantityOnHand")
        .lean(),
    ]);
    const stockMap = new Map<string, number>();
    for (const b of batches) {
      const k = String(b.itemId);
      stockMap.set(k, (stockMap.get(k) ?? 0) + (b.quantityOnHand ?? 0));
    }
    const lowItems = items.filter(
      (i) => (stockMap.get(String(i._id)) ?? 0) < (i.minimumStockLevel ?? 0)
    );
    if (lowItems.length > 0) {
      for (const userId of recipients) {
        const res = await dispatchNotification({
          organizationId: orgId,
          recipientUserId: userId,
          category: "low_inventory",
          priority: "high",
          title: `${lowItems.length} item(s) below minimum stock`,
          message: lowItems
            .slice(0, 5)
            .map((i) => `${i.name} (${i.sku})`)
            .join(", "),
          actionUrl: "/inventory/reports/low-stock",
          channels: ["in_app", "email"],
          dedupeKey: `low-stock:${dateTag}`,
        });
        if (res.created) notificationsSent += 1;
      }
    }
    return `Checked ${items.length} item(s); ${lowItems.length} low-stock; dispatched ${notificationsSent} alert(s).`;
  }

  if (job.jobType === "expiry_alerts") {
    const cutoff = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const expiring = await InventoryBatchModel.find(
      withTenantFilter(orgId, {
        quantityOnHand: { $gt: 0 },
        expiryDate: { $ne: null, $lte: cutoff },
      })
    )
      .select("batchNumber expiryDate")
      .lean();
    if (expiring.length > 0) {
      for (const userId of recipients) {
        const res = await dispatchNotification({
          organizationId: orgId,
          recipientUserId: userId,
          category: "expiring_inventory",
          priority: "high",
          title: `${expiring.length} inventory batch(es) expiring within 30 days`,
          message: expiring
            .slice(0, 5)
            .map((b) => b.batchNumber)
            .join(", "),
          actionUrl: "/inventory/reports/expiry",
          channels: ["in_app", "email"],
          dedupeKey: `expiry:${dateTag}`,
        });
        if (res.created) notificationsSent += 1;
      }
    }
    return `Found ${expiring.length} expiring batch(es); dispatched ${notificationsSent} alert(s).`;
  }

  if (job.jobType === "payment_reminders") {
    const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const dueInvoices = await InvoiceModel.find(
      withTenantFilter(orgId, {
        status: { $in: ["unpaid" as const, "partially_paid" as const] },
        dueDate: { $lte: soon },
      })
    )
      .select("invoiceNumber balanceDue dueDate")
      .lean();
    const totalDue = dueInvoices.reduce((s, i) => s + (i.balanceDue ?? 0), 0);
    if (dueInvoices.length > 0) {
      for (const userId of recipients) {
        const res = await dispatchNotification({
          organizationId: orgId,
          recipientUserId: userId,
          category: "payment_reminder",
          priority: "medium",
          title: `${dueInvoices.length} customer invoice(s) due soon/overdue`,
          message: `Outstanding total $${totalDue.toFixed(2)}: ${dueInvoices
            .slice(0, 4)
            .map((i) => i.invoiceNumber)
            .join(", ")}`,
          actionUrl: "/sales/deliveries",
          channels: ["in_app", "email"],
          dedupeKey: `payment-reminder:${dateTag}`,
        });
        if (res.created) notificationsSent += 1;
      }
    }
    return `Found ${dueInvoices.length} due invoice(s) ($${totalDue.toFixed(2)}); dispatched ${notificationsSent} reminder(s).`;
  }

  if (job.jobType === "scheduled_reminders") {
    const next7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const [upcomingTasks, upcomingHarvests] = await Promise.all([
      FieldTaskModel.countDocuments(
        withTenantFilter(orgId, {
          status: { $in: ["pending" as const, "assigned" as const, "in_progress" as const] },
          dueDate: { $lte: next7 },
        })
      ),
      HarvestPlanModel.countDocuments(
        withTenantFilter(orgId, {
          status: { $in: ["scheduled" as const, "in_progress" as const] },
          scheduledStartDate: { $lte: next7 },
        })
      ),
    ]);
    for (const userId of recipients) {
      const res = await dispatchNotification({
        organizationId: orgId,
        recipientUserId: userId,
        category: upcomingHarvests > 0 ? "harvest_reminder" : "task_deadline",
        priority: "medium",
        title: "Upcoming Field & Harvest Reminders",
        message: `${upcomingTasks} field task(s) due and ${upcomingHarvests} harvest plan(s) scheduled within 7 days.`,
        actionUrl: upcomingHarvests > 0 ? "/harvest/plans" : "/tasks",
        channels: ["in_app"],
        dedupeKey: `reminders:${dateTag}`,
      });
      if (res.created) notificationsSent += 1;
    }
    return `Scanned ${upcomingTasks} task(s) and ${upcomingHarvests} harvest plan(s); dispatched ${notificationsSent} reminder(s).`;
  }

  if (job.jobType === "periodic_report") {
    for (const userId of recipients) {
      const res = await dispatchNotification({
        organizationId: orgId,
        recipientUserId: userId,
        category: "system_alert",
        priority: "low",
        title: `Periodic Operations & Finance Summary (${dateTag})`,
        message:
          "Your scheduled summary report is ready. Review live P&L, cash flow, stock alerts, and harvest yield metrics in the dashboard.",
        actionUrl: "/finance/reports",
        channels: ["in_app", "email"],
        dedupeKey: `periodic-report:${dateTag}`,
      });
      if (res.created) notificationsSent += 1;
    }
    return `Generated periodic summary alert for ${notificationsSent} recipient(s).`;
  }

  return "No-op job completed.";
}

/**
 * Claims and executes due queued background jobs using atomic MongoDB locking
 * so independent cron/worker processes safely avoid duplicate execution.
 */
export async function runDueBackgroundJobs(options?: {
  organizationId?: string;
  workerId?: string;
  maxJobs?: number;
}): Promise<{ processed: number; succeeded: number; failed: number }> {
  await connectToDatabase();
  const workerId = options?.workerId ?? `worker-${process.pid}`;
  const maxJobs = options?.maxJobs ?? 20;

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (let i = 0; i < maxJobs; i += 1) {
    const filter: Record<string, unknown> = {
      status: "queued",
      scheduledFor: { $lte: new Date() },
      deletedAt: null,
    };
    if (options?.organizationId) {
      filter.organizationId = new Types.ObjectId(options.organizationId);
    }

    const claimed = (await BackgroundJobModel.findOneAndUpdate(
      filter,
      {
        $set: {
          status: "running",
          lockedBy: workerId,
          lockedAt: new Date(),
          startedAt: new Date(),
        },
        $inc: { attempts: 1 },
      },
      { sort: { scheduledFor: 1 }, new: true }
    )) as
      | (BackgroundJobDocument & {
          save: () => Promise<unknown>;
        })
      | null;

    if (!claimed) break;
    processed += 1;

    try {
      const summary = await executeJob(claimed);
      claimed.status = "completed";
      claimed.completedAt = new Date();
      claimed.resultSummary = summary;
      claimed.lastError = null;
      await claimed.save();
      succeeded += 1;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Job execution error";
      claimed.lastError = errMsg;
      if (claimed.attempts >= claimed.maxAttempts) {
        claimed.status = "failed";
      } else {
        claimed.status = "queued";
        claimed.scheduledFor = new Date(Date.now() + 5 * 60 * 1000);
      }
      claimed.lockedBy = null;
      await claimed.save();
      failed += 1;
    }
  }

  return { processed, succeeded, failed };
}
