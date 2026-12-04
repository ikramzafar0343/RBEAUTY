import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] leading-5 font-medium",
  {
    variants: {
      tone: {
        neutral: "bg-(--a-muted-bg) text-(--a-fg-2)",
        brand: "bg-(--a-primary-soft) text-(--a-primary)",
        success: "bg-(--a-success-soft) text-(--a-success)",
        warning: "bg-(--a-warning-soft) text-(--a-warning)",
        info: "bg-(--a-info-soft) text-(--a-info)",
        danger: "bg-(--a-danger-soft) text-(--a-danger)",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

export function Badge({
  tone,
  dot = true,
  className,
  children,
}: {
  tone?: BadgeTone | undefined;
  dot?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <span className={cn(badgeVariants({ tone }), className)}>
      {dot ? <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" /> : null}
      {children}
    </span>
  );
}
