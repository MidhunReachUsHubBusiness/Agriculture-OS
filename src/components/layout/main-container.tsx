import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function MainContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8",
        className
      )}
    >
      <div className="mx-auto w-full max-w-7xl space-y-6">{children}</div>
    </main>
  );
}
