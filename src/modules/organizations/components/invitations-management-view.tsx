"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { ColumnDef } from "@tanstack/react-table";
import { Copy, MailPlus, XCircle } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable } from "@/components/shared/data-table";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/utils/api-client";
import { formatDate } from "@/lib/utils/format";
import {
  createInvitationSchema,
  type CreateInvitationInput,
} from "../schemas/organization.schema";
import type {
  CreatedInvitationDTO,
  InvitationDTO,
} from "../services/invitation.service";
import type { RoleDTO } from "../services/role.service";

export function InvitationsManagementView({
  initialInvitations,
  roles,
  canManage,
}: {
  initialInvitations: InvitationDTO[];
  roles: RoleDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [invitations, setInvitations] = useState(initialInvitations);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<InvitationDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const defaultRoleId =
    roles.find((r) => !r.isOwnerRole)?.id ?? roles[0]?.id ?? "";

  const {
    register,
    control,
    setValue,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateInvitationInput>({
    resolver: zodResolver(createInvitationSchema),
    defaultValues: {
      email: "",
      roleId: defaultRoleId,
    },
  });

  const selectedRoleId = useWatch({ control, name: "roleId" });

  const reloadInvitations = async () => {
    const { data } = await apiFetch<InvitationDTO[]>("/api/invitations");
    setInvitations(data);
    router.refresh();
  };

  const onCreateInvite = async (values: CreateInvitationInput) => {
    try {
      const { data } = await apiFetch<CreatedInvitationDTO>(
        "/api/invitations",
        {
          method: "POST",
          body: JSON.stringify(values),
        }
      );

      setLatestInviteUrl(data.inviteUrl);
      setInviteModalOpen(false);
      reset({ email: "", roleId: defaultRoleId });
      toast.success(`Invitation created for ${data.email}`);
      await reloadInvitations();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to send invitation"
      );
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/invitations/${revokeTarget.id}`, {
        method: "DELETE",
      });
      toast.success(`Revoked invitation for ${revokeTarget.email}`);
      setRevokeTarget(null);
      await reloadInvitations();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to revoke invitation"
      );
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async (url: string) => {
    await navigator.clipboard.writeText(url);
    toast.success("Invitation link copied to clipboard");
  };

  const columns: ColumnDef<InvitationDTO>[] = useMemo(
    () => [
      {
        accessorKey: "email",
        header: "Invitee Email",
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.email}
          </span>
        ),
      },
      {
        accessorKey: "roleName",
        header: "Assigned Role",
        cell: ({ row }) => (
          <Badge variant="secondary">{row.original.roleName}</Badge>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.original.status;
          const variant =
            status === "accepted"
              ? "default"
              : status === "pending"
                ? "outline"
                : "destructive";
          return <Badge variant={variant}>{status}</Badge>;
        },
      },
      {
        accessorKey: "expiresAt",
        header: "Expires",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDate(row.original.expiresAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const invite = row.original;
          if (!canManage || invite.status !== "pending") return null;
          return (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setRevokeTarget(invite)}
              >
                <XCircle className="size-3.5" />
                Revoke
              </Button>
            </div>
          );
        },
      },
    ],
    [canManage]
  );

  return (
    <div className="space-y-4">
      {latestInviteUrl && (
        <div className="flex flex-col gap-2 rounded-xl border border-primary/25 bg-accent/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-foreground">
              Invitation Link Ready (expires in 7 days)
            </p>
            <p className="truncate font-mono text-xs text-primary">
              {latestInviteUrl}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => copyLink(latestInviteUrl)}
          >
            <Copy className="size-3.5" />
            Copy Link
          </Button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={invitations}
        searchKey="email"
        searchPlaceholder="Search invitations by email..."
        emptyTitle="No invitations issued yet"
        emptyDescription="Send an organization invitation to onboard team members with a specific role."
        toolbarActions={
          canManage ? (
            <Button size="sm" onClick={() => setInviteModalOpen(true)}>
              <MailPlus className="size-4" />
              Send Invitation
            </Button>
          ) : undefined
        }
      />

      <FormModal
        open={inviteModalOpen}
        onOpenChange={setInviteModalOpen}
        title="Invite User to Organization"
        description="Generate a one-time invitation link scoped to a specific organization role."
        footer={
          <>
            <Button
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setInviteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-invite-form"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating..." : "Create Invitation"}
            </Button>
          </>
        }
      >
        <form
          id="create-invite-form"
          onSubmit={handleSubmit(onCreateInvite)}
          className="space-y-4"
          noValidate
        >
          <FormFieldWrapper
            id="inviteEmail"
            label="Work Email"
            required
            error={errors.email?.message}
          >
            <Input
              id="inviteEmail"
              type="email"
              placeholder="colleague@company.com"
              {...register("email")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="inviteRole"
            label="Assigned Role"
            required
            error={errors.roleId?.message}
          >
            <Select
              value={selectedRoleId}
              onValueChange={(val) => {
                if (val) setValue("roleId", val);
              }}
            >
              <SelectTrigger id="inviteRole" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormFieldWrapper>
        </form>
      </FormModal>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title="Revoke Pending Invitation"
        description={
          revokeTarget
            ? `Revoke the pending invitation sent to ${revokeTarget.email}? The existing invite link will immediately stop working.`
            : ""
        }
        confirmLabel="Revoke Invitation"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleRevoke}
      />
    </div>
  );
}
