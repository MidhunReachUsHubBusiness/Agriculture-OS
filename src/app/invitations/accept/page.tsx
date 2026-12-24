"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Building2, CheckCircle2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { LoadingSpinner } from "@/components/shared/loading-state";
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
import type { InvitationPreviewDTO } from "@/modules/organizations/services/invitation.service";
import { cn } from "@/lib/utils";

function AcceptInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { data: session, status: sessionStatus, update } = useSession();

  const [preview, setPreview] = useState<InvitationPreviewDTO | null>(null);
  const [loading, setLoading] = useState(() => Boolean(token));
  const [error, setError] = useState<string | null>(() =>
    token ? null : "Invitation token is missing from the link."
  );
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    apiFetch<InvitationPreviewDTO>(
      `/api/invitations/preview?token=${encodeURIComponent(token)}`
    )
      .then(({ data }) => {
        if (!cancelled) {
          setPreview(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load invitation"
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    try {
      const { data } = await apiFetch<{
        organizationId: string;
        organizationName: string;
        roleName: string;
      }>("/api/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });

      await update({
        activeOrganizationId: data.organizationId,
        activeOrganizationName: data.organizationName,
        activeRoleName: data.roleName,
      });

      toast.success(`Joined ${data.organizationName} as ${data.roleName}`);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not accept invitation"
      );
    } finally {
      setAccepting(false);
    }
  };

  if (loading) {
    return (
      <Card className="mx-auto max-w-md p-8">
        <LoadingSpinner label="Verifying invitation..." />
      </Card>
    );
  }

  if (error || !preview) {
    return (
      <div className="mx-auto max-w-md">
        <ErrorState
          title="Invalid Invitation"
          description={error ?? "This invitation link is not valid."}
          backHref="/"
          backLabel="Return Home"
        />
      </div>
    );
  }

  const returnTo = `/invitations/accept?token=${encodeURIComponent(token)}`;
  const isAuthenticated = sessionStatus === "authenticated" && Boolean(session?.user);
  const emailMatches =
    isAuthenticated &&
    session?.user?.email?.toLowerCase() === preview.email.toLowerCase();

  return (
    <Card className="mx-auto max-w-md shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <Badge variant={preview.status === "pending" ? "default" : "secondary"}>
            {preview.status}
          </Badge>
          <MailCheck className="size-5 text-primary" />
        </div>
        <CardTitle className="text-xl">Organization Invitation</CardTitle>
        <CardDescription>
          You have been invited to collaborate inside{" "}
          <strong className="text-foreground">{preview.organizationName}</strong>.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Organization</span>
            <span className="flex items-center gap-1.5 font-medium">
              <Building2 className="size-4 text-primary" />
              {preview.organizationName}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Assigned Role</span>
            <Badge variant="secondary">{preview.roleName}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Invited Email</span>
            <span className="font-mono text-xs">{preview.email}</span>
          </div>
        </div>

        {preview.status !== "pending" ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            This invitation is currently <strong>{preview.status}</strong> and can
            no longer be accepted.
          </div>
        ) : !isAuthenticated ? (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Sign in or register using <strong>{preview.email}</strong> to accept
              this invitation.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(returnTo)}`}
                className={buttonVariants({ size: "sm" })}
              >
                Sign In
              </Link>
              <Link
                href={`/register?callbackUrl=${encodeURIComponent(returnTo)}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Register Account
              </Link>
            </div>
          </div>
        ) : !emailMatches ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            You are signed in as <strong>{session?.user?.email}</strong>, but
            this invitation was sent to <strong>{preview.email}</strong>. Sign in
            with the invited email to accept.
          </div>
        ) : (
          <Button
            className="w-full"
            disabled={accepting}
            onClick={handleAccept}
          >
            <CheckCircle2 className="size-4" />
            {accepting ? "Joining Organization..." : "Accept & Join Organization"}
          </Button>
        )}
      </CardContent>

      <CardFooter className="border-t pt-4">
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
        >
          Go to Dashboard
        </Link>
      </CardFooter>
    </Card>
  );
}

export default function AcceptInvitationPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-accent/35 via-background to-background p-4">
      <div className="w-full max-w-md">
        <Suspense
          fallback={
            <Card className="p-8">
              <LoadingSpinner label="Loading invitation..." />
            </Card>
          }
        >
          <AcceptInvitationContent />
        </Suspense>
      </div>
    </div>
  );
}
