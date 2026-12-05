"use client";

import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Film,
  Layers,
  Sparkles,
  Ticket,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/components/providers/LocaleProvider";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { useDragScroll } from "@/hooks/use-drag-scroll";
import { getCatalogPricing } from "@/lib/api/payments";
import { listSubscriptionPlans } from "@/lib/api/subscriptions";
import type { TranslationKey } from "@/lib/i18n";
import { swallow } from "@/lib/log";
import {
  SUBSCRIPTION_TIERS,
  UNLOCK_TIERS,
  findPlanTier,
  formatUsdAmount,
  type PlanTier,
} from "@/lib/pricing-tiers";

const MINI_TIER_KEY = "mini";
const PREMIUM_TIER_KEY = "premium";
const BEST_VALUE_TIER_KEY = "best-value";

const DURATION_KEYS = new Set<TranslationKey>([
  "pricingPlanBasicDuration",
  "pricingPlanValueDuration",
  "pricingPlanBestValueDuration",
  "pricingPlanPremiumDuration",
]);

function splitPlanCopy(plan: PlanTier) {
  const durationKey = plan.bulletKeys.find((key) => DURATION_KEYS.has(key));
  const featureKeys = plan.bulletKeys.filter((key) => !DURATION_KEYS.has(key));
  return { durationKey, featureKeys };
}

function TierIcon({ planKey }: { planKey: string }) {
  switch (planKey) {
    case MINI_TIER_KEY:
      return <Film size={14} aria-hidden />;
    case "value":
      return <Sparkles size={14} aria-hidden />;
    case BEST_VALUE_TIER_KEY:
      return <Layers size={14} aria-hidden />;
    case PREMIUM_TIER_KEY:
      return <Crown size={14} aria-hidden />;
    default:
      return <Ticket size={14} aria-hidden />;
  }
}

function HomePlanCard({ plan }: { plan: PlanTier }) {
  const { t } = useI18n();
  const { durationKey, featureKeys } = splitPlanCopy(plan);
  const recommended = Boolean(plan.recommended);
  const isMini = plan.key === MINI_TIER_KEY;
  const isPremium = plan.key === PREMIUM_TIER_KEY;

  const cardVariant = recommended
    ? "rt-plan-card--featured"
    : isPremium
      ? "rt-plan-card--premium"
      : "";

  const ctaClassName = recommended
    ? "bg-brand text-white shadow-[0_10px_24px_-8px_rgba(229,9,20,0.75)] hover:bg-brand-hover"
    : isPremium
      ? "rt-plan-btn--premium"
      : "rt-plan-btn--standard";

  const iconContainerClass = recommended
    ? "bg-brand/15 text-brand"
    : isPremium
      ? "rt-plan-vip-icon"
      : "border border-border bg-surface-elevated/80 text-text-muted";

  const checkContainerClass = recommended
    ? "bg-brand/15 text-brand"
    : isPremium
      ? "rt-plan-vip-icon"
      : "border border-border/80 bg-surface-elevated text-text-muted";

  return (
    <article className={["rt-plan-card", cardVariant].filter(Boolean).join(" ")}>
      {/* 1. Header: tier badge + name */}
      <header className="flex flex-col gap-3 pb-4">
        <div className="flex min-h-7 items-center justify-between gap-2">
          {recommended ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-0.5 text-[0.6875rem] font-extrabold uppercase tracking-[0.1em] text-white shadow-[0_6px_18px_-6px_rgba(229,9,20,0.8)]">
              <Sparkles size={11} aria-hidden />
              {t("pricingRecommended")}
            </span>
          ) : isPremium ? (
            <span className="rt-plan-vip-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-[0.08em]">
              <Crown size={11} aria-hidden />
              {t("homePlansVipBadge")}
            </span>
          ) : isMini ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[0.6875rem] font-semibold text-text-muted">
              <Film size={11} aria-hidden />
              {t("homePlansPassMini")}
            </span>
          ) : (
            <span className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-text-muted">
              {t("homePlansPassLabel")}
            </span>
          )}

          <span
            className={[
              "grid h-7 w-7 shrink-0 place-items-center rounded-lg",
              iconContainerClass,
            ].join(" ")}
            aria-hidden
          >
            <TierIcon planKey={plan.key} />
          </span>
        </div>

        <h3 className="text-xl font-extrabold leading-snug tracking-[-0.02em] text-text">
          {t(plan.nameKey)}
        </h3>
      </header>

      {/* 2. Price & billing duration */}
      <div className="flex flex-wrap items-baseline gap-2 pb-4">
        <div className="flex items-baseline gap-0.5 tabular-nums">
          <span className="text-base font-bold text-text-muted">$</span>
          <span className="text-[2.125rem] font-black leading-none tracking-[-0.035em] text-text">
            {plan.price}
          </span>
        </div>
        <span className="rounded-md border border-border bg-surface-elevated/80 px-2 py-0.5 text-[0.75rem] font-semibold text-text-muted">
          {durationKey ? `/ ${t(durationKey)}` : t("homePlansPerSeries")}
        </span>
      </div>

      {/* 3. Cinema pass seam */}
      <div aria-hidden className="rt-plan-seam" />

      {/* 4. Included perks */}
      <ul className="m-0 flex list-none flex-col gap-2.5 self-start p-0 py-4">
        {featureKeys.map((bulletKey) => (
          <li
            key={bulletKey}
            className={[
              "flex items-start gap-2.5 text-[0.8125rem] leading-snug",
              recommended ? "font-medium text-text/90" : "text-text-muted",
            ].join(" ")}
          >
            <span
              className={[
                "mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full",
                checkContainerClass,
              ].join(" ")}
            >
              <Check size={11} strokeWidth={2.75} aria-hidden />
            </span>
            <span>{t(bulletKey)}</span>
          </li>
        ))}
      </ul>

      {/* 5. Footer CTA (stretched link covers the whole card) */}
      <footer className="pt-1">
        <Link
          href="/pricing"
          className={[
            "rt-plan-card-link group/cta inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-center text-[0.8125rem] font-bold leading-snug transition-colors duration-200",
            ctaClassName,
          ].join(" ")}
        >
          <span>{t(plan.ctaKey)}</span>
          <ArrowRight
            size={14}
            className="shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </footer>
    </article>
  );
}

export function HomePlansSection() {
  const { t } = useI18n();
  const [tierPrices, setTierPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listSubscriptionPlans().catch(swallow("home plans: load plans", [])),
      getCatalogPricing().catch(swallow("home plans: load catalog pricing", null)),
    ]).then(([plans, catalog]) => {
      if (cancelled) return;
      const prices: Record<string, string> = {};
      if (catalog) {
        const unlock = formatUsdAmount(catalog.series_unlock_usd);
        if (unlock) prices[MINI_TIER_KEY] = unlock;
      }
      for (const plan of plans) {
        const tier = findPlanTier(plan.code);
        if (!tier) continue;
        const amount = formatUsdAmount(plan.price_usd);
        if (amount) prices[tier.key] = amount;
      }
      setTierPrices(prices);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const plans = useMemo(() => {
    const all = [...UNLOCK_TIERS, ...SUBSCRIPTION_TIERS];
    return all.map((plan) => {
      const live = tierPrices[plan.key];
      return live ? { ...plan, price: live } : plan;
    });
  }, [tierPrices]);

  const dragScrollRef = useDragScroll();

  function scrollRail(dir: -1 | 1) {
    dragScrollRef.current?.scrollBy({ left: dir * 300, behavior: "smooth" });
  }

  return (
    <section className="relative overflow-x-clip pt-8 pb-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-10 h-72 bg-[radial-gradient(ellipse_65%_75%_at_50%_0%,rgba(229,9,20,0.12),transparent_70%)]"
      />

      <SectionHeader
        title={t("homePlansTitle")}
        showSeeAll
        seeAllHref="/pricing"
        seeAllLabel={t("sectionSeeAll")}
      />

      <div className="relative z-1 mt-3 flex items-center justify-between gap-4 px-4 sm:px-6 md:px-8">
        <p className="text-[0.8125rem] leading-relaxed text-text-muted md:max-w-2xl">
          {t("homePlansDesc")}
        </p>

        <div className="hidden shrink-0 items-center gap-1.5 sm:flex xl:hidden">
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            aria-label={t("homePlansPrev")}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-border bg-surface text-text-muted transition-colors hover:border-border-hover hover:bg-surface-elevated hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => scrollRail(1)}
            aria-label={t("homePlansNext")}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-border bg-surface text-text-muted transition-colors hover:border-border-hover hover:bg-surface-elevated hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </div>

      <div
        ref={dragScrollRef}
        className="relative z-1 mt-4 overflow-x-auto overflow-y-visible px-4 pb-4 pt-2 snap-x snap-mandatory sm:px-6 md:px-8 xl:overflow-visible xl:pb-2 rt-scroll-rail rt-drag-rail rt-plans-rail"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {/* role="list" restores Safari list semantics suppressed by list-none + grid */}
        <ul role="list" className="rt-plans-grid m-0 list-none p-0">
          {plans.map((plan) => (
            <li key={plan.key} className="rt-plans-item snap-start">
              <HomePlanCard plan={plan} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
