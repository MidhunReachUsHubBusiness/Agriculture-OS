import Link from "next/link";
import { ArrowLeft, Sprout } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { APP_CONFIG } from "@/constants/app";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-accent/35 via-background to-background">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sprout className="size-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">
            {APP_CONFIG.name}
          </span>
        </Link>

        <Link
          href="/"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="size-3.5" />
          Back to Home
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
