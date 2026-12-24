"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { LoadingSpinner } from "@/components/shared/loading-state";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/modules/auth/schemas/auth.schema";
import { cn } from "@/lib/utils";

function ResetPasswordFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") ?? "";

  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: tokenFromUrl,
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (tokenFromUrl) {
      setValue("token", tokenFromUrl);
    }
  }, [tokenFromUrl, setValue]);

  const onSubmit = async (values: ResetPasswordInput) => {
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(values),
      });
      toast.success("Password updated. You can now sign in.");
      router.push("/login");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to reset password"
      );
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Security Recovery
          </span>
          <ShieldCheck className="size-4 text-primary" />
        </div>
        <CardTitle className="text-xl">Set a new password</CardTitle>
        <CardDescription>
          Provide your password reset token and choose a strong new password.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormFieldWrapper
            id="token"
            label="Reset Token"
            required
            error={errors.token?.message}
          >
            <Input
              id="token"
              placeholder="Paste reset token"
              aria-invalid={Boolean(errors.token)}
              {...register("token")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="password"
            label="New Password"
            required
            hint="Min 8 chars with uppercase, lowercase, and a number."
            error={errors.password?.message}
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
          </FormFieldWrapper>

          <FormFieldWrapper
            id="confirmPassword"
            label="Confirm New Password"
            required
            error={errors.confirmPassword?.message}
          >
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register("confirmPassword")}
            />
          </FormFieldWrapper>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Updating password..." : "Reset Password"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="border-t pt-4">
        <Link
          href="/login"
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-8">
          <LoadingSpinner label="Loading password reset..." />
        </Card>
      }
    >
      <ResetPasswordFormContent />
    </Suspense>
  );
}
