"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Check, CheckCheck, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/utils/api-client";
import {
  formatNotificationLabel,
  NOTIFICATION_CATEGORIES,
} from "../constants/notifications.constants";
import type {
  NotificationDTO,
  NotificationPreferencesDTO,
} from "../services/notification.service";

export function NotificationsCenterView({
  initialItems,
  initialUnreadCount,
  initialPreferences,
}: {
  initialItems: NotificationDTO[];
  initialUnreadCount: number;
  initialPreferences: NotificationPreferencesDTO;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [prefs, setPrefs] = useState(initialPreferences);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const filtered = items.filter((i) =>
    categoryFilter === "all" ? true : i.category === categoryFilter
  );

  async function handleMarkRead(id: string) {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark read");
    }
  }

  async function handleMarkAllRead() {
    try {
      await apiFetch("/api/notifications/mark-all-read", { method: "POST" });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success("All notifications marked as read");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    }
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const { data: updated } = await apiFetch<NotificationPreferencesDTO>(
        "/api/notifications/preferences",
        {
          method: "PUT",
          body: JSON.stringify(prefs),
        }
      );
      setPrefs(updated);
      toast.success("Notification preferences saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save preferences");
    } finally {
      setSavingPrefs(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">All Categories</option>
              {NOTIFICATION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {formatNotificationLabel(c)}
                </option>
              ))}
            </select>
            <Badge variant="secondary">{unreadCount} unread</Badge>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="size-4" />
            Mark All Read
          </Button>
        </div>

        <Card>
          <CardContent className="divide-y p-0">
            {filtered.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                <Bell className="mx-auto mb-2 size-6 opacity-40" />
                No notifications match this view.
              </div>
            ) : (
              filtered.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-4 px-4 py-3 ${
                    n.isRead ? "bg-background" : "bg-accent/30"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">{n.title}</span>
                      <Badge
                        variant={
                          n.priority === "critical" || n.priority === "high"
                            ? "destructive"
                            : "outline"
                        }
                        className="text-[10px]"
                      >
                        {n.priority}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        {formatNotificationLabel(n.category)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {n.deliveryRecords.map((dr, idx) => (
                        <span key={idx} className="font-mono">
                          {dr.channel}:{dr.status}
                        </span>
                      ))}
                      {n.actionUrl && (
                        <Link
                          href={n.actionUrl}
                          className="font-medium text-primary hover:underline"
                        >
                          Open →
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkRead(n.id)}
                      title="Mark read"
                    >
                      <Check className="size-4" />
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="size-4 text-primary" />
            Delivery Preferences
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePreferences} className="space-y-3 text-sm">
            {(
              [
                ["inAppEnabled", "In-App Notifications"],
                ["emailEnabled", "Email Alerts"],
                ["whatsappEnabled", "WhatsApp Business Alerts"],
                ["smsEnabled", "SMS Alerts"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-md border px-3 py-2"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) =>
                    setPrefs({ ...prefs, [key]: e.target.checked })
                  }
                  className="size-4 accent-primary"
                />
              </label>
            ))}

            <Button type="submit" size="sm" className="w-full" disabled={savingPrefs}>
              {savingPrefs ? "Saving..." : "Save Preferences"}
            </Button>

            <div className="border-t pt-3">
              <Link
                href="/settings/integrations"
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "w-full",
                })}
              >
                Configure Providers
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
