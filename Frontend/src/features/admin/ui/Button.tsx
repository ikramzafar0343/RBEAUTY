import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[9px] border font-medium transition-[background-color,border-color,color,box-shadow] duration-150 select-none disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--a-primary) [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border-(--a-primary) bg-(--a-primary) text-(--a-primary-fg) shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(66,23,27,0.35)] hover:border-(--a-primary-hover) hover:bg-(--a-primary-hover) active:bg-(--a-primary-press)",
        secondary:
          "border-(--a-border-strong) bg-(--a-surface) text-(--a-fg) shadow-[0_1px_0_rgba(36,29,27,0.05)] hover:bg-(--a-hover) active:bg-(--a-muted-bg)",
        ghost: "border-transparent bg-transparent text-(--a-fg-2) hover:bg-(--a-hover) hover:text-(--a-fg)",
        danger:
          "border-(--a-danger) bg-(--a-danger) text-white hover:brightness-95 active:brightness-90",
        dangerGhost: "border-transparent bg-transparent text-(--a-danger) hover:bg-(--a-danger-soft)",
        link: "h-auto border-transparent bg-transparent p-0 text-(--a-primary) underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-9 px-3.5 text-[13.5px]",
        lg: "h-11 px-5 text-[14.5px]",
        icon: "size-9 p-0",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonVariantProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

type ButtonLinkProps = ButtonVariantProps & {
  href: string;
  children: ReactNode;
  className?: string | undefined;
  /** Opens in a new tab (used for "View store" so the admin session tab stays put). */
  external?: boolean | undefined;
  "aria-label"?: string | undefined;
};

export function ButtonLink({
  className,
  variant,
  size,
  href,
  children,
  external = false,
  "aria-label": ariaLabel,
}: ButtonLinkProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (external) {
    return (
      <a href={href} className={classes} target="_blank" rel="noreferrer" aria-label={ariaLabel}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...(ariaLabel ? { "aria-label": ariaLabel } : {})}>
      {children}
    </Link>
  );
}
