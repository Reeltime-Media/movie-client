import { HomeView } from "@/components/home/HomeView";
import {
  listComingSoon,
  listFreeToday,
  listGenreRails,
  listHeroFeatured,
  listHomeSections,
  listPromotionBanners,
} from "@/lib/api/catalog";
import { listMoviesPage } from "@/lib/api/movies";
import { getCatalogPricing } from "@/lib/api/payments";
import { listSeriesPage } from "@/lib/api/series";
import { listSubscriptionPlans } from "@/lib/api/subscriptions";
import { listTvChannels } from "@/lib/api/tv";
import { movieToPoster } from "@/lib/api/mappers";
import { swallow } from "@/lib/log";
import { findPlanTier, formatUsdAmount } from "@/lib/pricing-tiers";

/** Enough movies for trending + genre rails without draining the full catalog. */
const HOME_MOVIE_LIMIT = 60;
const HOME_SERIES_LIMIT = 12;
/** Teaser of live TV on home — live channels first, then offline. */
const HOME_TV_LIMIT = 12;

// Public catalog is cached/revalidated on the server (ISR). Must be a literal.
// Keep this short so admin genre-rail / free-today edits show up quickly.
export const revalidate = 60;

export default async function Home() {
  const [
    movies,
    seriesList,
    promotionBanners,
    heroFeatured,
    freeToday,
    comingSoon,
    tvChannels,
    genreRails,
    homeSections,
    subscriptionPlans,
    catalogPricing,
  ] = await Promise.all([
    listMoviesPage(undefined, HOME_MOVIE_LIMIT).catch(swallow("home: load movies", [])),
    listSeriesPage(undefined, HOME_SERIES_LIMIT).catch(swallow("home: load series", [])),
    listPromotionBanners("home").catch(swallow("home: load promotion banners", [])),
    listHeroFeatured("home").catch(swallow("home: load hero featured", [])),
    listFreeToday().catch(swallow("home: load free today", [])),
    listComingSoon().catch(swallow("home: load coming soon", [])),
    listTvChannels().catch(swallow("home: load tv channels", [])),
    listGenreRails().catch(swallow("home: load genre rails", [])),
    listHomeSections().catch(swallow("home: load home sections", null)),
    listSubscriptionPlans().catch(swallow("home: load plans", [])),
    getCatalogPricing().catch(swallow("home: load catalog pricing", null)),
  ]);

  const initialTierPrices: Record<string, string> = {};
  if (catalogPricing) {
    const unlock = formatUsdAmount(catalogPricing.series_unlock_usd);
    if (unlock) initialTierPrices.mini = unlock;
  }
  for (const plan of subscriptionPlans) {
    const tier = findPlanTier(plan.code);
    if (!tier) continue;
    const amount = formatUsdAmount(plan.price_usd);
    if (amount) initialTierPrices[tier.key] = amount;
  }

  const homeTvChannels = [...tvChannels]
    .sort((a, b) => Number(b.status === "live") - Number(a.status === "live"))
    .slice(0, HOME_TV_LIMIT);

  // Public (signed-out) posters, rendered into the initial HTML for a fast LCP.
  // HomeView re-derives entitlement badges client-side once the user is known.
  const initialTrending = movies.map((m, i) => movieToPoster(m, i, new Set<string>()));
  // Everything in this rail is free while listed — FREE badge, no price.
  const initialFreeToday = freeToday.map((m, i) => ({
    ...movieToPoster(m, i, new Set<string>()),
    badge: { kind: "free", label: "FREE" } as const,
    entitlement: { kind: "none" } as const,
    watchHref: `/watch?slug=${m.slug}`,
  }));
  // Coming Soon: poster + trailer only — never a watch / buy CTA.
  const initialComingSoon = comingSoon.map((m, i) => ({
    ...movieToPoster(m, i, new Set<string>()),
    badge: { kind: "soon", label: "SOON" } as const,
    entitlement: { kind: "none" } as const,
    watchHref: "#",
  }));

  return (
    <HomeView
      movies={movies}
      seriesList={seriesList}
      initialTrending={initialTrending}
      initialFreeToday={initialFreeToday}
      initialComingSoon={initialComingSoon}
      tvChannels={homeTvChannels}
      promotionBanners={promotionBanners}
      heroFeatured={heroFeatured}
      genreRails={genreRails}
      homeSections={homeSections}
      initialTierPrices={initialTierPrices}
    />
  );
}
