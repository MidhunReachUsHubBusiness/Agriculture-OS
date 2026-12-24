import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-accent text-primary">
        <Compass className="size-7" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">
        Error 404
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The requested route does not exist in this workspace or belongs to an
        upcoming ERP phase.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>
          Go to Dashboard
        </Link>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
