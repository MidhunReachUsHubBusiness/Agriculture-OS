"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { KeyRound, Save } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper, FormSection } from "@/components/shared/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from "@/modules/auth/schemas/auth.schema";
import type { UserProfileDTO } from "@/modules/auth/services/auth.service";
import type { UserOrganizationSummary } from "@/modules/organizations/services/organization.service";

export function ProfileSettingsView({
  profile,
  memberships,
}: {
  profile: UserProfileDTO;
  memberships: UserOrganizationSummary[];
}) {
  const router = useRouter();
  const { update } = useSession();

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: profile.name,
      phone: profile.phone ?? "",
      jobTitle: profile.jobTitle ?? "",
      avatarUrl: profile.avatarUrl ?? "",
    },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSaveProfile = async (values: UpdateProfileInput) => {
    try {
      const { data } = await apiFetch<UserProfileDTO>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(values),
      });

      await update({
        name: data.name,
        avatarUrl: data.avatarUrl,
      });

      toast.success("Profile updated");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update profile"
      );
    }
  };

  const onChangePassword = async (values: ChangePasswordInput) => {
    try {
      await apiFetch("/api/profile/password", {
        method: "POST",
        body: JSON.stringify(values),
      });

      passwordForm.reset();
      toast.success("Password updated successfully");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update password"
      );
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={profileForm.handleSubmit(onSaveProfile)}
        className="space-y-4"
        noValidate
      >
        <FormSection
          title="Personal Details"
          description="Your user identity across all organizations."
        >
          <FormFieldWrapper
            id="profileName"
            label="Full Name"
            required
            error={profileForm.formState.errors.name?.message}
          >
            <Input id="profileName" {...profileForm.register("name")} />
          </FormFieldWrapper>

          <FormFieldWrapper id="profileEmail" label="Email Address">
            <Input id="profileEmail" value={profile.email} disabled />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="profileJobTitle"
            label="Job Title"
            error={profileForm.formState.errors.jobTitle?.message}
          >
            <Input
              id="profileJobTitle"
              {...profileForm.register("jobTitle")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="profilePhone"
            label="Phone"
            error={profileForm.formState.errors.phone?.message}
          >
            <Input id="profilePhone" {...profileForm.register("phone")} />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="profileAvatarUrl"
            label="Avatar URL"
            error={profileForm.formState.errors.avatarUrl?.message}
            className="sm:col-span-2"
          >
            <Input
              id="profileAvatarUrl"
              placeholder="https://..."
              {...profileForm.register("avatarUrl")}
            />
          </FormFieldWrapper>
        </FormSection>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={profileForm.formState.isSubmitting}
          >
            <Save className="size-4" />
            {profileForm.formState.isSubmitting
              ? "Saving..."
              : "Save Profile"}
          </Button>
        </div>
      </form>

      <form
        onSubmit={passwordForm.handleSubmit(onChangePassword)}
        className="space-y-4"
        noValidate
      >
        <FormSection
          title="Password & Security"
          description="Change your account password."
        >
          <FormFieldWrapper
            id="currentPassword"
            label="Current Password"
            required
            error={passwordForm.formState.errors.currentPassword?.message}
            className="sm:col-span-2"
          >
            <Input
              id="currentPassword"
              type="password"
              {...passwordForm.register("currentPassword")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="newPassword"
            label="New Password"
            required
            error={passwordForm.formState.errors.newPassword?.message}
          >
            <Input
              id="newPassword"
              type="password"
              {...passwordForm.register("newPassword")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="confirmPassword"
            label="Confirm New Password"
            required
            error={passwordForm.formState.errors.confirmPassword?.message}
          >
            <Input
              id="confirmPassword"
              type="password"
              {...passwordForm.register("confirmPassword")}
            />
          </FormFieldWrapper>
        </FormSection>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="outline"
            disabled={passwordForm.formState.isSubmitting}
          >
            <KeyRound className="size-4" />
            {passwordForm.formState.isSubmitting
              ? "Updating..."
              : "Change Password"}
          </Button>
        </div>
      </form>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organization Memberships</CardTitle>
          <CardDescription>
            Organizations your account belongs to and your assigned roles.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {memberships.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              You do not belong to any organization yet.
            </p>
          ) : (
            memberships.map((m) => (
              <div
                key={m.organizationId}
                className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">{m.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {m.slug}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{m.roleName}</Badge>
                  <Badge
                    variant={
                      m.membershipStatus === "active" ? "outline" : "destructive"
                    }
                  >
                    {m.membershipStatus}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
