"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/utils/api-client";
import {
  BACKGROUND_JOB_TYPES,
  formatNotificationLabel,
  type BackgroundJobType,
} from "../constants/notifications.constants";
import type { BackgroundJobDTO } from "../services/job-worker.service";

export function BackgroundJobsView({
  initialJobs,
}: {
  initialJobs: BackgroundJobDTO[];
}) {
  const router = useRouter();
  const [jobs, setJobs] = useState(initialJobs);
  const [jobType, setJobType] = useState<BackgroundJobType>("low_stock_alerts");
  const [busy, setBusy] = useState(false);

  async function handleEnqueue() {
    setBusy(true);
    try {
      const { data: created } = await apiFetch<BackgroundJobDTO>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({ jobType }),
      });
      setJobs((prev) => [created, ...prev]);
      toast.success(`Queued job: ${formatNotificationLabel(jobType)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to queue job");
    } finally {
      setBusy(false);
    }
  }

  async function handleRunDue() {
    setBusy(true);
    try {
      const { data } = await apiFetch<{
        processed: number;
        succeeded: number;
        failed: number;
      }>("/api/jobs/run", { method: "POST" });
      toast.success(
        `Processed ${data.processed} job(s): ${data.succeeded} succeeded, ${data.failed} failed`
      );
      const { data: latest } = await apiFetch<BackgroundJobDTO[]>("/api/jobs");
      setJobs(latest);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Worker run failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground">
        <p>
          Jobs are stored persistently in MongoDB (<code>backgroundjobs</code>) with atomic lock-based claiming. For production scheduling, invoke{" "}
          <code>npm exec tsx src/scripts/run-jobs.ts</code> or{" "}
          <code>POST /api/jobs/run</code> with <code>Authorization: Bearer $CRON_SECRET</code> from an external cron runner.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={jobType}
            onChange={(e) => setJobType(e.target.value as BackgroundJobType)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            {BACKGROUND_JOB_TYPES.filter((t) => t !== "notification_dispatch").map(
              (t) => (
                <option key={t} value={t}>
                  {formatNotificationLabel(t)}
                </option>
              )
            )}
          </select>
          <Button size="sm" variant="outline" disabled={busy} onClick={handleEnqueue}>
            <Plus className="size-4" />
            Enqueue Job
          </Button>
        </div>

        <Button size="sm" disabled={busy} onClick={handleRunDue}>
          {busy ? (
            <RefreshCw className="size-4 animate-spin" />
          ) : (
            <Play className="size-4" />
          )}
          Run Due Jobs Now
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Persistent Job Queue History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Job Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Result / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      No background jobs queued yet.
                    </td>
                  </tr>
                ) : (
                  jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="px-4 py-3 font-medium">
                        {formatNotificationLabel(j.jobType)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            j.status === "completed"
                              ? "default"
                              : j.status === "failed"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {j.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {j.attempts} / {j.maxAttempts}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(j.scheduledFor).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {j.lastError ? (
                          <span className="text-destructive">{j.lastError}</span>
                        ) : (
                          <span className="text-muted-foreground">
                            {j.resultSummary ?? "Pending"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
