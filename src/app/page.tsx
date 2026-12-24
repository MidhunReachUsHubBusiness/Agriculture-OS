import Link from "next/link";
import {
  ArrowRight,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { APP_CONFIG } from "@/constants/app";
import { cn } from "@/lib/utils";

const ARCHITECTURE_PILLARS = [
  {
    icon: Layers,
    title: "Modular Monolithic Architecture",
    description:
      "Cleanly isolated domain boundaries for farms, agronomy, inventory, harvest, commercial operations, and finance inside a unified Next.js App Router codebase.",
  },
  {
    icon: ShieldCheck,
    title: "Multi-Tenant Data Isolation",
    description:
      "Every organization-owned Mongoose schema enforces a mandatory, indexed organizationId reference paired with server-side tenant scope assertions.",
  },
  {
    icon: Lock,
    title: "Security & RBAC Foundation",
    description:
      "Structured role-permission matrices, Zod input validation, standardized error boundaries, and Auth.js contracts ready for credential authentication in Phase 1.",
  },
  {
    icon: Database,
    title: "MongoDB Atlas & Transactions",
    description:
      "Serverless-safe connection caching, health probes, standardized compound indexes, and replica-set transaction helpers for atomic multi-document operations.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sprout className="size-5" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight">
                {APP_CONFIG.name}
              </span>
              <span className="ml-2 hidden rounded-md bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground sm:inline-block">
                {APP_CONFIG.phase}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Register
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Open Dashboard
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b bg-gradient-to-b from-accent/40 via-background to-background py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="secondary" className="mb-4 px-3 py-1 text-xs font-medium">
                Phase 1 — Multi-Tenant Auth & Organization Management
              </Badge>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                Enterprise Resource Planning Built for Modern Agricultural Operations
              </h1>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
                A scalable, multi-tenant ERP platform engineered to unify farm assets,
                cultivation lifecycles, workforce management, inventory control,
                harvest logistics, sales, and agricultural finance.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
                >
                  Create Organization Account
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "w-full sm:w-auto"
                  )}
                >
                  Sign In to Workspace
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                Foundational Platform Architecture
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Phase 0 establishes the shared architectural guardrails, UI shell,
                and database conventions required before implementing domain modules.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {ARCHITECTURE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <Card key={pillar.title} className="border-border/80">
                    <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                        <Icon className="size-5" />
                      </div>
                      <div className="space-y-1">
                        <CardTitle className="text-base">{pillar.title}</CardTitle>
                        <CardDescription className="text-sm leading-relaxed">
                          {pillar.description}
                        </CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent />
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card/50 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p>
            {APP_CONFIG.name} — {APP_CONFIG.tagline}
          </p>
          <div className="flex items-center gap-4">
            <Link href="/api/health" className="hover:text-foreground hover:underline">
              API Health Status
            </Link>
            <Link href="/dashboard" className="hover:text-foreground hover:underline">
              Dashboard Shell
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
