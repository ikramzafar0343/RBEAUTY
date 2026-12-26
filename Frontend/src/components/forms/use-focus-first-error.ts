"use client";

import { type RefObject, useEffect } from "react";

/** After a failed submit (`result` changed), moves focus to the first field marked invalid. */
export function useFocusFirstError(form: RefObject<HTMLFormElement | null>, result: unknown): void {
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [form, result]);
}
