import type { InputHTMLAttributes, ReactNode } from "react";

/** Class names of the two storefront form styles. */
export const FORM_THEMES = {
  checkout: { field: "checkout-field", label: "checkout-label", control: "checkout-input", error: "checkout-field-error" },
  account: { field: "account-field", label: "account-field-label", control: "auth-input", error: "account-field-error" },
} as const;

export type FormTheme = keyof typeof FORM_THEMES;

export type FieldFrame = {
  theme: FormTheme;
  /** Also used as the element id and to link the error message. */
  name: string;
  label: string;
  error?: string | undefined;
  /** Takes the whole row of the form grid. */
  wide?: boolean | undefined;
};

/** Props that link a control to its label and error message. */
export function controlProps({ theme, name, error }: FieldFrame) {
  return {
    id: name,
    name,
    className: FORM_THEMES[theme].control,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${name}-error` : undefined,
  };
}

export function FieldShell({ theme, name, label, error, wide, children }: FieldFrame & { children: ReactNode }) {
  const classes = FORM_THEMES[theme];
  return (
    <div className={wide ? `${classes.field} form-field--wide` : classes.field}>
      <label className={classes.label} htmlFor={name}>
        {label}
      </label>
      {children}
      {error ? (
        <span id={`${name}-error`} className={classes.error}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function TextField({
  theme,
  name,
  label,
  error,
  wide,
  ...input
}: FieldFrame & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name" | "className">) {
  const frame = { theme, name, label, error, wide };
  return (
    <FieldShell {...frame}>
      <input {...controlProps(frame)} {...input} />
    </FieldShell>
  );
}
