"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <ErrorState
      title="Dashboard failed to render"
      description={
        process.env.NODE_ENV === "development"
          ? error.message
          : "An unexpected error occurred while loading the dashboard workspace."
      }
      digest={error.digest}
      onRetry={retry}
      backHref="/"
      backLabel="Return Home"
    />
  );
}
