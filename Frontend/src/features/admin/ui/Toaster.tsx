"use client";

import { Toaster as SonnerToaster } from "sonner";

/** Brand-styled toast region for save / publish / error feedback (announced politely to screen readers). */
export function AdminToaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      closeButton
      duration={4500}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-start gap-3 rounded-[12px] border border-white/10 bg-[#241d1b] px-4 py-3 text-white shadow-[0_12px_32px_rgba(36,29,27,0.22)] font-[family-name:var(--font-nourd)] sm:w-[360px]",
          title: "text-[13.5px] leading-5 font-medium",
          description: "mt-0.5 text-[12.5px] leading-snug text-white/75",
          icon: "mt-0.5 shrink-0 [&_svg]:size-4",
          closeButton:
            "absolute -top-2 -left-2 grid size-5 place-items-center rounded-full border border-white/20 bg-[#241d1b] text-white [&_svg]:size-3",
          error: "border-l-4 border-l-[#d9615f] [&_[data-icon]]:text-[#f0a3a3]",
          success: "[&_[data-icon]]:text-[#9fd3a8]",
          actionButton: "ml-auto shrink-0 rounded-md whitespace-nowrap bg-white/15 px-2.5 py-1 text-[12.5px] font-medium hover:bg-white/25",
        },
      }}
    />
  );
}
