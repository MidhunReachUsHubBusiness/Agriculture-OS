"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function RootError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <ErrorState
        className="max-w-lg"
        title="Application error"
        description={
          process.env.NODE_ENV === "development"
            ? error.message
            : "Something went wrong while rendering this page."
        }
        digest={error.digest}
        onRetry={retry}
        backHref="/"
        backLabel="Return Home"
      />
    </div>
  );
}
