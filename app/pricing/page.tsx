"use client";

import type { CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckoutSpinner } from "@/components/pay/CheckoutSpinner";
import { PageShell } from "@/components/layout/PageShell";
import { PricingPlanCard } from "@/components/pay/PricingPlanCard";
import { SeriesPickerModal } from "@/components/pay/SeriesPickerModal";
import { SeriesUnlockCheckoutModal, SubscriptionCheckoutModal } from "@/components/pay/CheckoutModals";
import { useI18n } from "@/components/providers/LocaleProvider";
import { useAuth } from "@/hooks/auth/use-auth";
import { listSubscriptionPlans } from "@/lib/api/subscriptions";
import { getCatalogPricing } from "@/lib/api/payments";
import type { SeriesRead } from "@/lib/api/types";
import {
  UNLOCK_TIERS,
  SUBSCRIPTION_TIERS,
  findPlanTier,
  formatUsdAmount,
  type PlanTier,
} from "@/lib/pricing-tiers";
import { pageTitleClassName } from "@/lib/ui/page-title";

const MINI_TIER_KEY = "mini";

function PricingPageInner() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { loggedIn } = useAuth();
  const [notice, setNotice] = useState("");
  const [pickingSeries, setPickingSeries] = useState(false);
  const [checkoutPlanCode, setCheckoutPlanCode] = useState<string | null>(null);
  const [checkoutSeries, setCheckoutSeries] = useState<{
    slug: string;
    title: string;
    watchHref: string;
  } | null>(null);
  // Maps a pricing-card tier key (e.g. "basic", "value") to the live plan code
  // the admin actually has active — the card that gets a real checkout vs. the
  // "unavailable" notice depends on whether a plan is currently configured for it.
  const [tierPlanCodes, setTierPlanCodes] = useState<Record<string, string>>({});
  const [tierPrices, setTierPrices] = useState<Record<string, string>>({});

  // Set when this page was reached from a specific series' "subscribe to
  // unlock" CTA (see seriesPricingHref) — that's the only context in which
  // the Mini (per-series unlock) card has anything to purchase.
  const seriesSlug = params.get("slug");
  const seriesTitle = params.get("title") || seriesSlug || "this series";
  const seriesSeason = params.get("season") || "1";
  const seriesEpisode = params.get("episode") || "1";

  useEffect(() => {
    let cancelled = false;
    Promise.all([listSubscriptionPlans(), getCatalogPricing()])
      .then(([plans, catalog]) => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        const prices: Record<string, string> = {
          [MINI_TIER_KEY]: formatUsdAmount(catalog.series_unlock_usd),
        };
        for (const plan of plans) {
          const tier = findPlanTier(plan.code);
          if (!tier) continue;
          map[tier.key] = plan.code;
          prices[tier.key] = formatUsdAmount(plan.price_usd);
        }
        setTierPlanCodes(map);
        setTierPrices(prices);
      })
      .catch(() => {
        // Leave maps empty — cards fall back to static tier copy / unavailable notice.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function displayTier(plan: PlanTier): PlanTier {
    const live = tierPrices[plan.key];
    return live ? { ...plan, price: live } : plan;
  }

  function handleChoosePlan(plan: PlanTier) {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent("/pricing")}`);
      return;
    }

    if (plan.key === MINI_TIER_KEY) {
      setNotice("");
      if (!seriesSlug) {
        setPickingSeries(true);
        return;
      }
      setCheckoutSeries({
        slug: seriesSlug,
        title: seriesTitle,
        watchHref: `/watch/series/${seriesSlug}/${seriesSeason}/${seriesEpisode}`,
      });
      return;
    }

    const planCode = tierPlanCodes[plan.key];
    if (!planCode) {
      setNotice(t("pricingBarayDisabled"));
      return;
    }
    setNotice("");
    setCheckoutPlanCode(planCode);
  }

  function handlePickSeries(series: SeriesRead) {
    setPickingSeries(false);
    setCheckoutSeries({
      slug: series.slug,
      title: series.title,
      watchHref: `/watch/series/${series.slug}/1/1`,
    });
  }

  return (
    <PageShell wide>
      <section className="px-6 pb-16 pt-14 md:px-8 md:pt-16">
        <div
          className="rt-page-fade-up mx-auto max-w-lg text-center"
          style={{ "--rt-enter-delay": "20ms" } as CSSProperties}
        >
          <h1 className={[pageTitleClassName, "text-center"].join(" ")}>{t("pricingTitle")}</h1>
          <p className="mt-3 text-[13px] leading-relaxed text-text-muted">{t("pricingDesc")}</p>
        </div>

        {notice ? (
          <p className="mx-auto mt-4 max-w-lg text-center text-[13px] text-danger">{notice}</p>
        ) : null}

        <div className="mx-auto mt-10 grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
          {UNLOCK_TIERS.map((plan, index) => (
            <PricingPlanCard
              key={plan.key}
              plan={displayTier(plan)}
              delayMs={80 + index * 60}
              onChoose={handleChoosePlan}
            />
          ))}
        </div>

        <div className="mx-auto mt-4 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SUBSCRIPTION_TIERS.map((plan, index) => (
            <PricingPlanCard
              key={plan.key}
              plan={displayTier(plan)}
              delayMs={200 + index * 60}
              onChoose={handleChoosePlan}
            />
          ))}
        </div>

        <p className="mt-8 text-center text-[12px] text-text-muted">{t("pricingSecureNote")}</p>
      </section>

      {checkoutPlanCode ? (
        <SubscriptionCheckoutModal
          planCode={checkoutPlanCode}
          onClose={() => setCheckoutPlanCode(null)}
        />
      ) : null}

      {checkoutSeries ? (
        <SeriesUnlockCheckoutModal
          seriesSlug={checkoutSeries.slug}
          title={checkoutSeries.title}
          watchHref={checkoutSeries.watchHref}
          onClose={() => setCheckoutSeries(null)}
        />
      ) : null}

      {pickingSeries ? (
        <SeriesPickerModal onSelect={handlePickSeries} onClose={() => setPickingSeries(false)} />
      ) : null}
    </PageShell>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={<CheckoutSpinner fullWidth />}>
      <PricingPageInner />
    </Suspense>
  );
}
