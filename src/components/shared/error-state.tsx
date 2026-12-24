"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  digest?: string;
  onRetry?: () => void;
  backHref?: string;
  backLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Unable to load this section",
  description = "An unexpected error interrupted this request. You can retry safely or return to the dashboard.",
  digest,
  onRetry,
  backHref,
  backLabel = "Return to Dashboard",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-destructive/25 bg-destructive/5 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </div>
      <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {digest && (
        <p className="mt-2 font-mono text-xs text-muted-foreground">
          Reference ID: {digest}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {onRetry && (
          <Button variant="default" size="sm" onClick={onRetry}>
            <RotateCcw className="size-3.5" />
            Try again
          </Button>
        )}
        {backHref && (
          <Link href={backHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
            {backLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
