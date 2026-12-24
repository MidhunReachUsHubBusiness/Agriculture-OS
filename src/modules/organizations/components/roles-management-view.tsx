"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Edit3, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { FormModal } from "@/components/shared/form-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PERMISSION_GROUPS } from "@/lib/auth/permissions";
import type { Permission } from "@/lib/auth/types";
import { apiFetch } from "@/lib/utils/api-client";
import type { RoleDTO } from "../services/role.service";

export function RolesManagementView({
  initialRoles,
  canManage,
}: {
  initialRoles: RoleDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [roles, setRoles] = useState(initialRoles);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleDTO | null>(null);

  const [roleName, setRoleName] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<Permission[]>(
    []
  );
  const [busy, setBusy] = useState(false);

  const reloadRoles = async () => {
    const { data } = await apiFetch<RoleDTO[]>("/api/roles");
    setRoles(data);
    router.refresh();
  };

  const openCreateModal = () => {
    setEditingRole(null);
    setRoleName("");
    setRoleDescription("");
    setSelectedPermissions(["organization.view"]);
    setModalOpen(true);
  };

  const openEditModal = (role: RoleDTO) => {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDescription(role.description ?? "");
    setSelectedPermissions([...role.permissions]);
    setModalOpen(true);
  };

  const togglePermission = (permission: Permission, checked: boolean) => {
    setSelectedPermissions((prev) => {
      if (checked) {
        return prev.includes(permission) ? prev : [...prev, permission];
      }
      return prev.filter((item) => item !== permission);
    });
  };

  const handleSaveRole = async () => {
    if (!roleName.trim()) {
      toast.error("Role name is required");
      return;
    }
    if (selectedPermissions.length === 0) {
      toast.error("Select at least one permission");
      return;
    }

    setBusy(true);
    try {
      if (editingRole) {
        await apiFetch(`/api/roles/${editingRole.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: roleName,
            description: roleDescription,
            permissions: selectedPermissions,
          }),
        });
        toast.success(`Updated role "${roleName}"`);
      } else {
        await apiFetch("/api/roles", {
          method: "POST",
          body: JSON.stringify({
            name: roleName,
            description: roleDescription,
            permissions: selectedPermissions,
          }),
        });
        toast.success(`Created custom role "${roleName}"`);
      }

      setModalOpen(false);
      await reloadRoles();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save role"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/api/roles/${deleteTarget.id}`, {
        method: "DELETE",
      });
      toast.success(`Deleted role "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await reloadRoles();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete role"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="size-4" />
            Create Custom Role
          </Button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {roles.map((role) => (
          <Card key={role.id} className="flex flex-col justify-between">
            <CardHeader className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary" />
                  <CardTitle className="text-base">{role.name}</CardTitle>
                </div>
                <div className="flex items-center gap-1">
                  {role.isOwnerRole ? (
                    <Badge variant="default">Owner</Badge>
                  ) : role.isSystem ? (
                    <Badge variant="secondary">System</Badge>
                  ) : (
                    <Badge variant="outline">Custom</Badge>
                  )}
                </div>
              </div>
              <CardDescription className="text-xs leading-relaxed">
                {role.description || "Custom organization role"}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Assigned members</span>
                <span className="font-semibold text-foreground">
                  {role.memberCount}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Granular permissions</span>
                <span className="font-semibold text-foreground">
                  {role.permissions.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1 pt-1">
                {role.permissions.slice(0, 5).map((perm) => (
                  <Badge
                    key={perm}
                    variant="outline"
                    className="font-mono text-[10px]"
                  >
                    {perm}
                  </Badge>
                ))}
                {role.permissions.length > 5 && (
                  <Badge variant="secondary" className="text-[10px]">
                    +{role.permissions.length - 5} more
                  </Badge>
                )}
              </div>

              {canManage && (
                <div className="flex items-center gap-2 border-t pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => openEditModal(role)}
                  >
                    <Edit3 className="size-3.5" />
                    Permissions
                  </Button>
                  {!role.isSystem && !role.isOwnerRole && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${role.name}`}
                      onClick={() => setDeleteTarget(role)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <FormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        size="lg"
        title={editingRole ? `Configure Role: ${editingRole.name}` : "Create Custom Role"}
        description="Assign granular permissions across agricultural and administrative capabilities."
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleSaveRole}>
              {busy ? "Saving..." : "Save Role"}
            </Button>
          </>
        }
      >
        <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormFieldWrapper id="roleName" label="Role Name" required>
              <Input
                id="roleName"
                disabled={Boolean(editingRole?.isSystem)}
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="e.g. Regional Agronomist"
              />
            </FormFieldWrapper>
            <FormFieldWrapper id="roleDesc" label="Description">
              <Textarea
                id="roleDesc"
                rows={1}
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Short summary of role scope"
              />
            </FormFieldWrapper>
          </div>

          <div className="space-y-4">
            {PERMISSION_GROUPS.map((group) => (
              <div key={group.group} className="space-y-2 rounded-lg border p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  {group.group}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.permissions.map((perm) => {
                    const checked = selectedPermissions.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex cursor-pointer items-start gap-2.5 rounded-md p-1.5 hover:bg-muted/60"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(nextChecked) =>
                            togglePermission(perm.key, Boolean(nextChecked))
                          }
                          className="mt-0.5"
                        />
                        <span className="space-y-0.5">
                          <span className="block text-xs font-medium text-foreground">
                            {perm.label}{" "}
                            <code className="font-mono text-[10px] text-muted-foreground">
                              ({perm.key})
                            </code>
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {perm.description}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Custom Role"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Roles with assigned members must be reassigned first.`
            : ""
        }
        confirmLabel="Delete Role"
        variant="destructive"
        isLoading={busy}
        onConfirm={handleDeleteRole}
      />
    </div>
  );
}
