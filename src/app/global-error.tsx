"use client";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-neutral-50 p-6 text-neutral-900 antialiased">
        <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-red-700">
            Critical Application Error
          </p>
          <h1 className="mt-2 text-xl font-semibold">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-neutral-600">
            A root-level error occurred. You can safely retry loading the
            application.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-xs text-neutral-500">
              Reference: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => retry()}
            className="mt-5 inline-flex h-9 items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
