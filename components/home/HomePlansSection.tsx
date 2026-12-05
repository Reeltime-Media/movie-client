"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PricingPlanCard } from "@/components/pay/PricingPlanCard";
import { useI18n } from "@/components/providers/LocaleProvider";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { useDragScroll } from "@/hooks/use-drag-scroll";
import { getCatalogPricing } from "@/lib/api/payments";
import { listSubscriptionPlans } from "@/lib/api/subscriptions";
import { swallow } from "@/lib/log";
import {
  SUBSCRIPTION_TIERS,
  UNLOCK_TIERS,
  findPlanTier,
  formatUsdAmount,
} from "@/lib/pricing-tiers";

const MINI_TIER_KEY = "mini";

export function HomePlansSection({
  initialTierPrices,
}: {
  initialTierPrices?: Record<string, string>;
} = {}) {
  const { t } = useI18n();
  const hasServerPrices = Boolean(initialTierPrices && Object.keys(initialTierPrices).length > 0);
  const [tierPrices, setTierPrices] = useState<Record<string, string>>(
    () => initialTierPrices ?? {},
  );

  useEffect(() => {
    if (hasServerPrices) return;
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
  }, [hasServerPrices]);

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
        className="relative z-1 mt-3 overflow-x-auto px-4 pb-4 pt-4 snap-x snap-mandatory sm:px-6 md:px-8 xl:overflow-visible xl:pb-2 rt-scroll-rail rt-drag-rail"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {/* role="list" restores Safari list semantics suppressed by list-none + grid */}
        <ul
          role="list"
          className="m-0 grid list-none grid-flow-col auto-cols-[min(264px,78vw)] gap-4 p-0 sm:auto-cols-[252px] xl:grid-flow-row xl:grid-cols-5 xl:auto-cols-auto"
        >
          {plans.map((plan, index) => (
            <li key={plan.key} className="snap-start">
              <PricingPlanCard plan={plan} delayMs={60 + index * 40} href="/pricing" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
