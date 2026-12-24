"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Lock } from "lucide-react";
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
import { loginSchema, type LoginInput } from "@/modules/auth/schemas/auth.schema";
import { cn } from "@/lib/utils";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setAuthError(null);

    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (result?.error) {
      const message = "Invalid email or password, or your account is suspended.";
      setAuthError(message);
      toast.error(message);
      return;
    }

    toast.success("Signed in successfully");
    router.push(callbackUrl);
    router.refresh();
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Workspace Access
          </span>
          <Lock className="size-4 text-primary" />
        </div>
        <CardTitle className="text-xl">Sign in to AgriCore ERP</CardTitle>
        <CardDescription>
          Enter your account credentials to access your organizations and modules.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {authError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
          >
            {authError}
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

          <div className="space-y-1">
            <FormFieldWrapper
              id="password"
              label="Password"
              required
              error={errors.password?.message}
            >
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </FormFieldWrapper>
            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t pt-4 text-xs">
        <span className="text-muted-foreground">New to AgriCore ERP?</span>
        <Link
          href={
            callbackUrl && callbackUrl !== "/dashboard"
              ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}`
              : "/register"
          }
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-8">
          <LoadingSpinner label="Loading sign-in form..." />
        </Card>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
