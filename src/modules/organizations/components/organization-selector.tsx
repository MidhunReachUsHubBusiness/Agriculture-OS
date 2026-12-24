"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowRight, Building2, CheckCircle2, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch } from "@/lib/utils/api-client";
import { formatDate } from "@/lib/utils/format";
import type { UserOrganizationSummary } from "../services/organization.service";

export function OrganizationSelector({
  organizations,
}: {
  organizations: UserOrganizationSummary[];
}) {
  const router = useRouter();
  const { update } = useSession();
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  const handleSelect = async (organizationId: string) => {
    setSwitchingId(organizationId);
    try {
      const { data } = await apiFetch<UserOrganizationSummary>(
        "/api/organizations/switch",
        {
          method: "POST",
          body: JSON.stringify({ organizationId }),
        }
      );

      await update({
        activeOrganizationId: data.organizationId,
        activeOrganizationName: data.name,
        activeRoleId: data.roleId,
        activeRoleName: data.roleName,
        permissions: data.permissions,
      });

      toast.success(`Active organization set to ${data.name}`);
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to switch organization"
      );
    } finally {
      setSwitchingId(null);
    }
  };

  if (organizations.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="No organizations yet"
        description="Create your first agriculture organization or accept an invitation link from your team administrator."
        actionLabel="Create Organization"
        actionHref="/organizations/new"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {organizations.map((org) => {
          const isSuspended = org.membershipStatus !== "active";
          return (
            <Card
              key={org.organizationId}
              className={
                org.isActiveWorkspace
                  ? "border-primary/50 ring-1 ring-primary/20"
                  : undefined
              }
            >
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <Building2 className="size-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {org.isActiveWorkspace && (
                      <Badge variant="default" className="gap-1">
                        <CheckCircle2 className="size-3" />
                        Active
                      </Badge>
                    )}
                    {isSuspended && (
                      <Badge variant="destructive">Suspended</Badge>
                    )}
                  </div>
                </div>
                <div>
                  <CardTitle className="text-base">{org.name}</CardTitle>
                  <CardDescription className="font-mono text-xs">
                    {org.slug}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="space-y-2 text-xs text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span>Role</span>
                  <Badge variant="secondary">{org.roleName}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span>Permissions</span>
                  <span className="font-medium text-foreground">
                    {org.permissions.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Joined</span>
                  <span>{formatDate(org.joinedAt)}</span>
                </div>
              </CardContent>

              <CardFooter className="border-t pt-3">
                <Button
                  className="w-full"
                  variant={org.isActiveWorkspace ? "outline" : "default"}
                  size="sm"
                  disabled={
                    isSuspended || Boolean(switchingId)
                  }
                  onClick={() => handleSelect(org.organizationId)}
                >
                  {switchingId === org.organizationId
                    ? "Switching..."
                    : isSuspended
                      ? "Membership Suspended"
                      : org.isActiveWorkspace
                        ? "Open Active Workspace"
                        : "Switch to Workspace"}
                  <ArrowRight className="size-3.5" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Link
          href="/organizations/new"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Plus className="size-4" />
          Create Another Organization
        </Link>
      </div>
    </div>
  );
}
