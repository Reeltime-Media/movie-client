/** Shared surface + control class names — keep checkout, auth, and cards consistent. */

export const cardClassName =
  "rounded-xl border border-border bg-surface";

export const cardHighlightClassName =
  "rounded-xl border border-brand/40 bg-surface";

export const primaryButtonClassName =
  "inline-flex w-full cursor-pointer items-center justify-center rounded-lg bg-brand px-4 py-3.5 text-[14px] font-bold text-white shadow-[0_8px_24px_-8px_rgba(229,9,20,0.55)] transition-all duration-200 hover:bg-brand-hover hover:shadow-[0_12px_28px_-8px_rgba(229,9,20,0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";

export const secondaryButtonClassName =
  "inline-flex cursor-pointer items-center justify-center rounded-lg border border-border bg-surface px-4 py-2.5 text-[13px] font-semibold text-text transition-colors duration-200 hover:border-border-hover hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
