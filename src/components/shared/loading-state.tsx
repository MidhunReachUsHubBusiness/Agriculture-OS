import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sprout,
  UploadCloud,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { APP_CONFIG } from "@/constants/app";
import { cn } from "@/lib/utils";

export function LoadingSpinner({
  className,
  label = "Loading...",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-2 text-sm text-muted-foreground",
        className
      )}
    >
      <Loader2 className="size-4 animate-spin text-primary" />
      <span>{label}</span>
    </div>
  );
}

export const InlineLoader = LoadingSpinner;

export function ButtonLoader({
  label,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function PageLoader({
  label = "Preparing workspace...",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 py-12"
    >
      <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Sprout className="size-6 animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="space-y-1 text-center">
        <p className="text-sm font-semibold tracking-tight text-foreground">
          {APP_CONFIG.name}
        </p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <div className="erp-progress-bar h-1 w-44 rounded-full" />
    </div>
  );
}

export function CardGridSkeleton({
  count = 4,
  columnsClass = "grid gap-4 sm:grid-cols-2 lg:grid-cols-4",
}: {
  count?: number;
  columnsClass?: string;
}) {
  return (
    <div className={columnsClass}>
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index}>
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-28" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-36 max-w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export const CardSkeleton = CardGridSkeleton;

export function ChartSkeleton({
  className,
  heightClass = "h-72",
}: {
  className?: string;
  heightClass?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <Skeleton className="h-5 w-48" />
      </CardHeader>
      <CardContent>
        <div
          className={cn(
            "flex items-end gap-3 rounded-lg border bg-muted/20 p-4",
            heightClass
          )}
        >
          {[42, 68, 55, 80, 62, 90, 48, 74].map((h, i) => (
            <Skeleton
              key={i}
              className="flex-1 rounded-t-md"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function TableLoadingSkeleton({
  rows = 5,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-8 w-28" />
      </div>
      <div className="space-y-2 pt-2">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid gap-3 py-2"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: columns }).map((_, colIndex) => (
              <Skeleton key={colIndex} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export const TableSkeleton = TableLoadingSkeleton;

function PageHeaderSkeleton() {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-36" />
      </div>
    </div>
  );
}

export function PageLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <CardGridSkeleton count={4} />
      <TableLoadingSkeleton rows={6} columns={5} />
    </div>
  );
}

export const PageSkeleton = PageLoadingSkeleton;

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <CardGridSkeleton
        count={5}
        columnsClass="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <TableLoadingSkeleton rows={5} columns={5} />
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </CardContent>
      </Card>
      <CardGridSkeleton
        count={10}
        columnsClass="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <TableLoadingSkeleton rows={6} columns={6} />
    </div>
  );
}

export function UploadProgress({
  fileName,
  status,
  progress,
  errorMessage,
  onRetry,
  className,
}: {
  fileName: string;
  status: "uploading" | "success" | "error";
  progress?: number;
  errorMessage?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const hasRealProgress =
    typeof progress === "number" && Number.isFinite(progress);

  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border bg-card p-3 text-xs",
        status === "error" && "border-destructive/40 bg-destructive/5",
        status === "success" && "border-primary/30 bg-accent/30",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {status === "uploading" && (
            <UploadCloud className="size-4 shrink-0 animate-pulse text-primary motion-reduce:animate-none" />
          )}
          {status === "success" && (
            <CheckCircle2 className="size-4 shrink-0 text-primary" />
          )}
          {status === "error" && (
            <AlertCircle className="size-4 shrink-0 text-destructive" />
          )}
          <span className="truncate font-medium text-foreground">
            {fileName}
          </span>
        </div>
        {status === "uploading" && (
          <span className="shrink-0 text-muted-foreground">
            {hasRealProgress ? `${Math.round(progress)}%` : "Uploading..."}
          </span>
        )}
        {status === "success" && (
          <span className="shrink-0 font-medium text-primary">Uploaded</span>
        )}
        {status === "error" && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1 font-medium text-destructive hover:underline"
          >
            <RotateCcw className="size-3" />
            Retry
          </button>
        )}
      </div>

      {status === "uploading" &&
        (hasRealProgress ? (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        ) : (
          <div className="erp-progress-bar h-1.5 w-full rounded-full" />
        ))}

      {status === "error" && errorMessage && (
        <p className="text-[11px] text-destructive">{errorMessage}</p>
      )}
    </div>
  );
}
