"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Lock, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { FormFieldWrapper } from "@/components/shared/form-field";
import { emailSchema } from "@/lib/validations/common";
import { cn } from "@/lib/utils";

const loginPlaceholderSchema = z.object({
  organizationSlug: z
    .string()
    .trim()
    .min(2, "Organization identifier must be at least 2 characters"),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters"),
});

type LoginPlaceholderValues = z.infer<typeof loginPlaceholderSchema>;

export default function LoginPlaceholderPage() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginPlaceholderValues>({
    resolver: zodResolver(loginPlaceholderSchema),
    defaultValues: {
      organizationSlug: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async () => {
    toast.info("Authentication activates in Phase 1", {
      description:
        "Phase 0 provides the validated UI and security contracts. Auth.js credential login and tenant session issuance are implemented in Phase 1.",
    });
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">Phase 0 Placeholder</Badge>
          <Lock className="size-4 text-primary" />
        </div>
        <CardTitle className="text-xl">Sign in to your organization</CardTitle>
        <CardDescription>
          Multi-tenant workspace authentication shell. Full Auth.js session
          verification will be enabled in Phase 1.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-accent/50 p-3 text-xs text-accent-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>
            Form validation uses React Hook Form + Zod. No synthetic sessions or
            bypassed credentials are created in Phase 0.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormFieldWrapper
            id="organizationSlug"
            label="Organization Code"
            required
            error={errors.organizationSlug?.message}
          >
            <Input
              id="organizationSlug"
              placeholder="e.g. green-valley-farms"
              autoComplete="organization"
              aria-invalid={Boolean(errors.organizationSlug)}
              {...register("organizationSlug")}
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

          <FormFieldWrapper
            id="password"
            label="Password"
            required
            error={errors.password?.message}
          >
            <Input
              id="password"
              type="password"
              placeholder="Enter password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
          </FormFieldWrapper>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            Validate Form (Phase 1 Pending)
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t pt-4">
        <span className="text-xs text-muted-foreground">
          Previewing ERP shell?
        </span>
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Go to Dashboard Shell
        </Link>
      </CardFooter>
    </Card>
  );
}
