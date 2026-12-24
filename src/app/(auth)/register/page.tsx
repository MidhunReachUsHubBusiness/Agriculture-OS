"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { UserPlus } from "lucide-react";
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
  registerSchema,
  type RegisterInput,
} from "@/modules/auth/schemas/auth.schema";
import { cn } from "@/lib/utils";

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/organizations/new";
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: "",
      jobTitle: "",
    },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(values),
      });

      const loginResult = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });

      if (loginResult?.error) {
        toast.success("Account created. Please sign in.");
        router.push("/login");
        return;
      }

      toast.success("Account created successfully");
      router.push(callbackUrl);
      router.refresh();
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to create account";
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Account Onboarding
          </span>
          <UserPlus className="size-4 text-primary" />
        </div>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>
          Register your user profile, then create or join an agricultural organization.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormFieldWrapper
            id="name"
            label="Full Name"
            required
            error={errors.name?.message}
          >
            <Input
              id="name"
              placeholder="e.g. Elena Rostova"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
          </FormFieldWrapper>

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

          <div className="grid gap-3 sm:grid-cols-2">
            <FormFieldWrapper
              id="jobTitle"
              label="Job Title"
              error={errors.jobTitle?.message}
            >
              <Input
                id="jobTitle"
                placeholder="e.g. Farm Director"
                {...register("jobTitle")}
              />
            </FormFieldWrapper>

            <FormFieldWrapper
              id="phone"
              label="Phone"
              error={errors.phone?.message}
            >
              <Input
                id="phone"
                placeholder="+1-555-0100"
                {...register("phone")}
              />
            </FormFieldWrapper>
          </div>

          <FormFieldWrapper
            id="password"
            label="Password"
            required
            hint="Min 8 chars with uppercase, lowercase, and a number."
            error={errors.password?.message}
          >
            <Input
              id="password"
              type="password"
              placeholder="Create a strong password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
          </FormFieldWrapper>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create Account"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t pt-4 text-xs">
        <span className="text-muted-foreground">Already have an account?</span>
        <Link
          href="/login"
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-8">
          <LoadingSpinner label="Loading registration..." />
        </Card>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
