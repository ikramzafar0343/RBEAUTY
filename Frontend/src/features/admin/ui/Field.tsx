import { ChevronDown } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

const controlBase =
  "w-full rounded-[9px] border border-(--a-border-strong) bg-(--a-surface) px-3 text-[14px] text-(--a-fg) shadow-[inset_0_1px_1px_rgba(36,29,27,0.04)] transition-[border-color,box-shadow] duration-150 placeholder:text-(--a-fg-3) hover:border-[#c6bcab] focus:border-(--a-primary) focus:shadow-[0_0_0_3px_var(--a-ring)] focus:outline-none disabled:cursor-not-allowed disabled:bg-(--a-subtle) disabled:text-(--a-fg-3) aria-[invalid=true]:border-(--a-danger)";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlBase, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlBase, "min-h-24 py-2 leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn("relative", className)}>
      <select className={cn(controlBase, "h-9 cursor-pointer appearance-none pr-9")} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-(--a-fg-3)"
      />
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  className,
  optional = false,
  children,
}: {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode | undefined;
  error?: string | undefined;
  className?: string | undefined;
  optional?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-(--a-fg)">
        {label}
        {optional ? <span className="ml-1 font-normal text-(--a-fg-3)">(optional)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-[12.5px] text-(--a-danger)">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-[12.5px] leading-snug text-(--a-fg-3)">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Input with a leading or trailing unit (currency, %). */
export function AffixInput({
  prefix,
  suffix,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { prefix?: string | undefined; suffix?: string | undefined }) {
  return (
    <div className={cn("relative flex items-center", className)}>
      {prefix ? (
        <span className="pointer-events-none absolute left-3 text-[13px] text-(--a-fg-3)">{prefix}</span>
      ) : null}
      <Input
        className={cn(
          prefix && "pl-11",
          suffix && "pr-9",
          "tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
        )}
        {...props}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-3 text-[13px] text-(--a-fg-3)">{suffix}</span>
      ) : null}
    </div>
  );
}
