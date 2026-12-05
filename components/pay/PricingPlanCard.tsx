"use client";

import { Check, Star } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useI18n } from "@/components/providers/LocaleProvider";
import type { PlanTier } from "@/lib/pricing-tiers";
import { cardClassName, cardHighlightClassName, primaryButtonClassName } from "@/lib/ui/surfaces";

const secondaryPlanButtonClassName =
  "inline-flex w-full cursor-pointer items-center justify-center rounded-lg bg-border-hover px-4 py-3.5 text-[14px] font-bold text-text transition-colors duration-200 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export function PricingPlanCard({
  plan,
  delayMs = 0,
  onChoose,
  href,
}: {
  plan: PlanTier;
  delayMs?: number;
  onChoose?: (plan: PlanTier) => void;
  href?: string;
}) {
  const { t } = useI18n();
  const ctaClassName = plan.recommended ? primaryButtonClassName : secondaryPlanButtonClassName;

  return (
    <article
      className={[
        "rt-page-fade-up relative flex h-full flex-col p-5 transition-colors duration-200 md:p-6",
        plan.recommended ? cardHighlightClassName : cardClassName,
      ].join(" ")}
      style={delayMs > 0 ? ({ "--rt-enter-delay": `${delayMs}ms` } as CSSProperties) : undefined}
    >
      {plan.recommended ? (
        <span className="absolute -top-3 right-4 inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-[10px] font-bold text-white">
          <Star size={11} className="fill-current" aria-hidden />
          {t("pricingRecommended")}
        </span>
      ) : null}

      <div className="mb-3 text-[15px] font-semibold text-text-muted">{t(plan.nameKey)}</div>

      <div className="mb-4 text-[28px] font-extrabold tracking-[-0.02em] text-brand md:text-[32px]">
        ${plan.price}
      </div>

      <ul className="mb-6 flex-1 space-y-2">
        {plan.bulletKeys.map((bulletKey) => (
          <li key={bulletKey} className="flex items-start gap-2 text-[12px] text-text-muted">
            <Check size={13} className="mt-0.5 shrink-0" aria-hidden />
            {t(bulletKey)}
          </li>
        ))}
      </ul>

      {href ? (
        <Link href={href} className={ctaClassName}>
          {t(plan.ctaKey)}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => onChoose?.(plan)}
          className={ctaClassName}
        >
          {t(plan.ctaKey)}
        </button>
      )}
    </article>
  );
}
