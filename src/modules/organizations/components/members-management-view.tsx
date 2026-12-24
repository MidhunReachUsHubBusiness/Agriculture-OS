"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Ban,
  CheckCircle2,
  MailPlus,
  MoreHorizontal,
  Shield,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable } from "@/components/shared/data-table";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import type { OrganizationMemberDTO } from "../services/membership.service";
import type { RoleDTO } from "../services/role.service";

export function MembersManagementView({
  initialMembers,
  roles,
  currentUserId,
  canManage,
  canInvite,
}: {
  initialMembers: OrganizationMemberDTO[];
  roles: RoleDTO[];
  currentUserId: string;
  canManage: boolean;
  canInvite: boolean;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [roleDialogMember, setRoleDialogMember] =
    useState<OrganizationMemberDTO | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [suspendMemberTarget, setSuspendMemberTarget] =
    useState<OrganizationMemberDTO | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [removeMemberTarget, setRemoveMemberTarget] =
    useState<OrganizationMemberDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const reloadMembers = async () => {
    const { data } = await apiFetch<OrganizationMemberDTO[]>(
      "/api/memberships?limit=100"
    );
    setMembers(data);
    router.refresh();
  };

  const handleUpdateRole = async () => {
    if (!roleDialogMember || !selectedRoleId) return;
    setBusy(true);
    try {
      await apiFetch(`/api/memberships/${roleDialogMember.id}`, {
        method: "PATCH",
        body: JSON.stringify({ roleId: selectedRoleId }),
      });
      toast.success(`Updated role for ${roleDialogMember.name}`);
      setRoleDialogMember(null);
      await reloadMembers();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update role"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSuspend = async () => {
    if (!suspendMemberTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/memberships/${suspendMemberTarget.id}/suspend`, {
        method: "POST",
        body: JSON.stringify({ reason: suspendReason }),
      });
      toast.success(`Suspended ${suspendMemberTarget.name}`);
      setSuspendMemberTarget(null);
      setSuspendReason("");
      await reloadMembers();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to suspend member"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReactivate = async (member: OrganizationMemberDTO) => {
    setBusy(true);
    try {
      await apiFetch(`/api/memberships/${member.id}/reactivate`, {
        method: "POST",
      });
      toast.success(`Reactivated ${member.name}`);
      await reloadMembers();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to reactivate member"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!removeMemberTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/memberships/${removeMemberTarget.id}`, {
        method: "DELETE",
      });
      toast.success(`Removed ${removeMemberTarget.name} from organization`);
      setRemoveMemberTarget(null);
      await reloadMembers();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to remove member"
      );
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnDef<OrganizationMemberDTO>[] = useMemo(
    () => [
      {
        accessorKey: "name",
        header: "Member",
        cell: ({ row }) => {
          const m = row.original;
          return (
            <div>
              <p className="font-medium text-foreground">
                {m.name}
                {m.userId === currentUserId && (
                  <span className="ml-1.5 text-xs text-primary">(You)</span>
                )}
              </p>
              <p className="text-xs text-muted-foreground">{m.email}</p>
            </div>
          );
        },
      },
      {
        accessorKey: "roleName",
        header: "Role",
        cell: ({ row }) => (
          <Badge variant={row.original.isOwnerRole ? "default" : "secondary"}>
            {row.original.roleName}
          </Badge>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.original.status;
          return (
            <Badge variant={status === "active" ? "outline" : "destructive"}>
              {status === "active" ? "Active" : "Suspended"}
            </Badge>
          );
        },
      },
      {
        accessorKey: "joinedAt",
        header: "Joined",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDate(row.original.joinedAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const member = row.original;
          if (!canManage) return null;
          const isSelf = member.userId === currentUserId;

          return (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Manage ${member.name}`}
                    />
                  }
                >
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => {
                      setRoleDialogMember(member);
                      setSelectedRoleId(member.roleId);
                    }}
                  >
                    <Shield className="size-4" />
                    <span>Change Role</span>
                  </DropdownMenuItem>
                  {!isSelf && member.status === "active" && (
                    <DropdownMenuItem
                      onClick={() => {
                        setSuspendMemberTarget(member);
                        setSuspendReason("");
                      }}
                    >
                      <Ban className="size-4" />
                      <span>Suspend Membership</span>
                    </DropdownMenuItem>
                  )}
                  {!isSelf && member.status === "suspended" && (
                    <DropdownMenuItem onClick={() => handleReactivate(member)}>
                      <CheckCircle2 className="size-4" />
                      <span>Reactivate Membership</span>
                    </DropdownMenuItem>
                  )}
                  {!isSelf && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setRemoveMemberTarget(member)}
                      >
                        <Trash2 className="size-4" />
                        <span>Remove Member</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canManage, currentUserId]
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={members}
        searchKey="name"
        searchPlaceholder="Search members by name..."
        emptyTitle="No organization members"
        emptyDescription="Invite team members to collaborate inside this workspace."
        toolbarActions={
          canInvite ? (
            <Link
              href="/settings/invitations"
              className={buttonVariants({ size: "sm" })}
            >
              <MailPlus className="size-4" />
              Invite User
            </Link>
          ) : undefined
        }
      />

      <FormModal
        open={Boolean(roleDialogMember)}
        onOpenChange={(open) => {
          if (!open) setRoleDialogMember(null);
        }}
        title="Assign Member Role"
        description={
          roleDialogMember
            ? `Update permissions for ${roleDialogMember.name} (${roleDialogMember.email}).`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setRoleDialogMember(null)}
            >
              Cancel
            </Button>
            <Button disabled={busy || !selectedRoleId} onClick={handleUpdateRole}>
              {busy ? "Updating..." : "Save Role"}
            </Button>
          </>
        }
      >
        <FormFieldWrapper id="memberRoleSelect" label="Organization Role" required>
          <Select
            value={selectedRoleId}
            onValueChange={(val) => {
              if (val) setSelectedRoleId(val);
            }}
          >
            <SelectTrigger id="memberRoleSelect" className="w-full">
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
      </FormModal>

      <FormModal
        open={Boolean(suspendMemberTarget)}
        onOpenChange={(open) => {
          if (!open) setSuspendMemberTarget(null);
        }}
        title="Suspend Membership"
        description={
          suspendMemberTarget
            ? `Suspending ${suspendMemberTarget.name} immediately revokes their access to this organization.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setSuspendMemberTarget(null)}
            >
              Cancel
            </Button>
            <Button variant="destructive" disabled={busy} onClick={handleSuspend}>
              {busy ? "Suspending..." : "Suspend Member"}
            </Button>
          </>
        }
      >
        <FormFieldWrapper id="suspendReason" label="Suspension Reason (optional)">
          <Input
            id="suspendReason"
            placeholder="e.g. Seasonal contract ended"
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
        </FormFieldWrapper>
      </FormModal>

      <ConfirmDialog
        open={Boolean(removeMemberTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveMemberTarget(null);
        }}
        title="Remove Organization Member"
        description={
          removeMemberTarget
            ? `Remove ${removeMemberTarget.name} from this organization? They can only rejoin via a new invitation.`
            : ""
        }
        confirmLabel="Remove Member"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleRemove}
      />
    </div>
  );
}
