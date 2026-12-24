"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { FormFieldWrapper } from "@/components/shared/form-field";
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
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/modules/auth/schemas/auth.schema";
import { cn } from "@/lib/utils";

export default function ForgotPasswordPage() {
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    try {
      const { data } = await apiFetch<{
        message: string;
        devResetUrl?: string;
      }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(values),
      });

      setSubmittedMessage(data.message);
      setDevResetUrl(data.devResetUrl ?? null);
      toast.success("Password reset request processed");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to process request"
      );
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Account Recovery
          </span>
          <KeyRound className="size-4 text-primary" />
        </div>
        <CardTitle className="text-xl">Forgot your password?</CardTitle>
        <CardDescription>
          Enter your work email and we will issue a secure one-time password reset
          token.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {submittedMessage && (
          <div className="space-y-2 rounded-lg border border-primary/25 bg-accent/60 p-3 text-xs text-accent-foreground">
            <p className="font-medium">{submittedMessage}</p>
            {devResetUrl && (
              <div className="space-y-1 border-t border-primary/20 pt-2">
                <p className="font-semibold text-foreground">
                  Development Reset Link:
                </p>
                <Link
                  href={devResetUrl}
                  className="block break-all font-mono text-[11px] text-primary underline"
                >
                  {devResetUrl}
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormFieldWrapper
            id="email"
            label="Work Email"
            required
            error={errors.email?.message}
          >
            <Input
              id="email"
              type="email"
              placeholder="name@organization.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </FormFieldWrapper>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Issuing reset link..." : "Send Reset Instructions"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t pt-4 text-xs">
        <Link
          href="/login"
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Back to sign in
        </Link>
        <Link
          href="/reset-password"
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Have a token?
        </Link>
      </CardFooter>
    </Card>
  );
}
