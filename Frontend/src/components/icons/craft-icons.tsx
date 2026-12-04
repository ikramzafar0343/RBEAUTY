import type { IconProps } from "@/components/icons/icon-props";

/** Tailoring and craft marks used in feature lists and as small decorative accents. */

/** Four-hole tailoring button: the house accent mark. */
export function IconTailorButton({ className }: IconProps) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="5.4" stroke="currentColor" strokeWidth="1" opacity="0.55" />
      <circle cx="10.1" cy="10.1" r="0.95" fill="currentColor" />
      <circle cx="13.9" cy="10.1" r="0.95" fill="currentColor" />
      <circle cx="10.1" cy="13.9" r="0.95" fill="currentColor" />
      <circle cx="13.9" cy="13.9" r="0.95" fill="currentColor" />
    </svg>
  );
}

export function IconLeather({ className }: IconProps) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 7.5c2-2.8 5-4 8.2-3.2 2.4.6 4 2.4 4.3 4.8.4 3.2-1.2 6.2-3.8 7.8-2.4 1.5-5.4 1.4-7.6-.2C5.2 15 4.4 11.4 6.5 7.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M9.2 10.5c1.4-.8 3-.8 4.4 0M10 13.8c1-.5 2.2-.5 3.2 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Hand-stitch / artisan craft mark. */

export function IconStitch({ className }: IconProps) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 18.5 12.2 5.8l2.4 1.3L7.4 19.8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12.4 6.2 18.8 4.8l.6 2.4-5.2 3.1" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8.2 14.2h2.2M9.4 16.4h2.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Balance / fit mark. */

export function IconBalance({ className }: IconProps) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4.5v15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M5.5 8.5h13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 8.5 4.8 14.2h4.4L7 8.5ZM17 8.5l-2.2 5.7h4.4L17 8.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M9.5 19.5h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
