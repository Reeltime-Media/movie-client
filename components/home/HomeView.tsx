"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PosterScrollRail } from "@/components/catalog/PosterScrollRail";
import { Hero } from "@/components/home/Hero";
import { HomeGenreRails } from "@/components/home/HomeGenreRails";
import { HomePlansSection } from "@/components/home/HomePlansSection";
import { HomeSectionsFeed } from "@/components/home/HomeSectionsFeed";
import { PromotionBannerStrip } from "@/components/home/PromotionBannerStrip";
import { PageShell } from "@/components/layout/PageShell";
import { useI18n } from "@/components/providers/LocaleProvider";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { TvChannelRail } from "@/components/tv/TvChannelRail";
import { listPurchases } from "@/lib/api/purchases";
import { listWatchProgress } from "@/lib/api/playback";
import { hasActiveSubscription, listMySubscriptions } from "@/lib/api/subscriptions";
import { movieToPoster, seriesToPoster } from "@/lib/api/mappers";
import { useAuth } from "@/hooks/auth/use-auth";
import { useUser } from "@/hooks/auth/use-user";
import { isAdminUser } from "@/lib/auth/is-admin";
import { swallow } from "@/lib/log";
import type { PosterCardProps } from "@/types/poster-card";
import type {
  GenreRailRead,
  HeroFeaturedSlide,
  HomeSectionPublic,
  PromotionBannerRead,
} from "@/lib/api/catalog";
import type {
  ContentListItemRead,
  SeriesRead,
  TvChannelRead,
  WatchProgressRead,
} from "@/lib/api/types";

type HomeViewProps = {
  movies: ContentListItemRead[];
  seriesList: SeriesRead[];
  initialTrending: PosterCardProps[];
  initialFreeToday: PosterCardProps[];
  initialComingSoon: PosterCardProps[];
  tvChannels: TvChannelRead[];
  promotionBanners: PromotionBannerRead[];
  heroFeatured: HeroFeaturedSlide[];
  genreRails?: GenreRailRead[];
  /** When present, home layout is driven by the page builder. */
  homeSections?: HomeSectionPublic[] | null;
  /** Server-resolved plan prices (ISR) so home plan cards render without client flash. */
  initialTierPrices?: Record<string, string>;
};

const RAIL_LIMIT = 12;
const RECENT_LIMIT = 10;

export function HomeView({
  movies,
  seriesList,
  initialTrending,
  initialFreeToday,
  initialComingSoon,
  tvChannels,
  promotionBanners,
  heroFeatured,
  genreRails = [],
  homeSections = null,
  initialTierPrices,
}: HomeViewProps) {
  const { t } = useI18n();
  const { loggedIn } = useAuth();
  const { user } = useUser();
  const isAdmin = isAdminUser(user);

  const [ownedIds, setOwnedIds] = useState<Set<string>>(() => new Set());
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [continuePosters, setContinuePosters] = useState<PosterCardProps[]>([]);
  // Gated on loggedIn (rather than reset via setState in the fetch effect) so
  // a logout can't leave a stale "subscribed" badge on movie posters.
  const hasSubscription = loggedIn && subscriptionActive;

  const freeTodayRailRef = useRef<HTMLDivElement>(null);
  const comingSoonRailRef = useRef<HTMLDivElement>(null);
  const trendingRailRef = useRef<HTMLDivElement>(null);
  const continueRailRef = useRef<HTMLDivElement>(null);
  const libraryRailRef = useRef<HTMLDivElement>(null);

  const movieById = useMemo(() => {
    const map = new Map<string, ContentListItemRead>();
    for (const movie of movies) map.set(movie.id, movie);
    return map;
  }, [movies]);

  const seriesPosters = useMemo(
    () =>
      seriesList
        .slice(0, RAIL_LIMIT)
        .map((s, i) => seriesToPoster(s, i, { hasSubscription, isAdmin })),
    [seriesList, hasSubscription, isAdmin],
  );

  const topMoviePosters = useMemo(
    () =>
      movies
        .slice(0, RECENT_LIMIT)
        .map((m, i) => movieToPoster(m, i, ownedIds, isAdmin, hasSubscription)),
    [movies, ownedIds, isAdmin, hasSubscription],
  );

  const libraryPosters = useMemo(
    () =>
      movies
        .filter((m) => ownedIds.has(m.id))
        .slice(0, RAIL_LIMIT)
        .map((m, i) => movieToPoster(m, i, ownedIds, isAdmin, hasSubscription)),
    [movies, ownedIds, isAdmin, hasSubscription],
  );

  // Distinct from the "recently added" banner rail — skip the first RECENT_LIMIT.
  const trendingPosters = useMemo(() => {
    const fromCatalog = movies
      .slice(RECENT_LIMIT, RECENT_LIMIT + RAIL_LIMIT)
      .map((m, i) => movieToPoster(m, i, ownedIds, isAdmin, hasSubscription));
    if (fromCatalog.length > 0) return fromCatalog;
    const recentIds = new Set(movies.slice(0, RECENT_LIMIT).map((m) => m.id));
    return initialTrending
      .filter((p) => !p.contentId || !recentIds.has(p.contentId))
      .slice(0, RAIL_LIMIT);
  }, [movies, ownedIds, isAdmin, hasSubscription, initialTrending]);
  const visibleContinuePosters = loggedIn ? continuePosters : [];

  useEffect(() => {
    let cancelled = false;
    listPurchases()
      .catch(swallow("home: load purchases", []))
      .then((purchases) => {
        if (cancelled) return;
        setOwnedIds(new Set(purchases.map((p) => p.content_id)));
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    listMySubscriptions()
      .catch(swallow("home: load subscriptions", []))
      .then((subs) => {
        if (cancelled) return;
        setSubscriptionActive(hasActiveSubscription(subs));
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    listWatchProgress()
      .catch(swallow("home: load watch progress", [] as WatchProgressRead[]))
      .then((progress) => {
        if (cancelled) return;
        const posters: PosterCardProps[] = [];
        for (const row of progress) {
          if (posters.length >= RAIL_LIMIT) break;
          const movie = movieById.get(row.content_id);
          if (!movie) continue;
          posters.push(movieToPoster(movie, posters.length, ownedIds, isAdmin, hasSubscription));
        }
        setContinuePosters(posters);
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn, movieById, ownedIds, isAdmin, hasSubscription]);

  const displayBanners = useMemo((): PromotionBannerRead[] => {
    if (promotionBanners.length > 0) return promotionBanners;
    return [
      {
        id: "reeltime-plus-fallback",
        title: t("homePlusTitle"),
        subtitle: t("homePlusDesc"),
        image_key: null,
        cta_label: t("homePlusCta"),
        cta_href: "/pricing",
        placement: "home",
        is_active: true,
        sort_order: 0,
        starts_at: null,
        ends_at: null,
        created_at: "",
        updated_at: "",
      },
    ];
  }, [promotionBanners, t]);

  const useBuilder = Boolean(homeSections && homeSections.length > 0);

  return (
    <PageShell fullWidth footer>
      {useBuilder ? (
        <HomeSectionsFeed
          sections={homeSections!}
          movies={movies}
          seriesList={seriesList}
          fallbackTvChannels={tvChannels}
          fallbackHero={heroFeatured}
          fallbackBanners={displayBanners}
          fallbackFreeToday={initialFreeToday}
          fallbackComingSoon={initialComingSoon}
          fallbackGenreRails={genreRails}
          ownedIds={ownedIds}
          isAdmin={isAdmin}
          hasSubscription={hasSubscription}
          loggedIn={loggedIn}
          continuePosters={visibleContinuePosters}
          libraryPosters={libraryPosters}
          initialTierPrices={initialTierPrices}
          isEntitled={(channel) =>
            channel.is_free || (loggedIn && hasSubscription) || isAdmin
          }
        />
      ) : (
        <>
          <div
            className="rt-page-fade-in hidden md:block"
            style={{ "--rt-enter-delay": "0ms" } as CSSProperties}
          >
            <Hero
              featuredSlides={heroFeatured}
              fallbackMovies={movies}
              fallbackSeries={seriesList}
            />
          </div>

          {tvChannels.length > 0 ? (
            <ScrollReveal as="section" className="pt-8 pb-6">
              <TvChannelRail
                channels={tvChannels}
                isEntitled={(channel) =>
                  channel.is_free || (loggedIn && hasSubscription) || isAdmin
                }
              />
            </ScrollReveal>
          ) : null}

          {initialFreeToday.length > 0 && (
            <ScrollReveal as="section" className="pt-8 pb-6">
              <SectionHeader title={t("homeFreeTodayTitle")} scrollRef={freeTodayRailRef} />
              <PosterScrollRail
                posters={initialFreeToday}
                gutter="sm"
                scrollRef={freeTodayRailRef}
              />
            </ScrollReveal>
          )}

          <ScrollReveal as="section" className="pt-8 pb-6">
            <SectionHeader
              title={t("homeMostWatchedTitle")}
              showSeeAll
              seeAllHref="/movies"
              seeAllLabel={t("sectionSeeAll")}
            />
            <PosterScrollRail posters={topMoviePosters} gutter="sm" autoScroll direction="left" />
          </ScrollReveal>

          <ScrollReveal>
            <HomePlansSection initialTierPrices={initialTierPrices} />
          </ScrollReveal>

          {initialComingSoon.length > 0 && (
            <ScrollReveal as="section" className="pt-8 pb-6">
              <SectionHeader title={t("homeComingSoonTitle")} scrollRef={comingSoonRailRef} />
              <PosterScrollRail
                posters={initialComingSoon}
                gutter="sm"
                scrollRef={comingSoonRailRef}
              />
            </ScrollReveal>
          )}

          <section className="pt-8 pb-6">
            <SectionHeader
              title={t("moviesTrendingTitle")}
              showSeeAll
              seeAllHref="/movies"
              seeAllLabel={t("sectionSeeAll")}
              scrollRef={trendingRailRef}
            />
            <PosterScrollRail posters={trendingPosters} gutter="sm" scrollRef={trendingRailRef} />
          </section>

          <section className="pt-8 pb-6">
            <SectionHeader
              title={t("seriesSubscribeTitle")}
              showSeeAll
              seeAllHref="/series"
              seeAllLabel={t("sectionSeeAll")}
            />
            <PosterScrollRail posters={seriesPosters} gutter="sm" />
          </section>

          <section className="pt-4 pb-2">
            <PromotionBannerStrip banners={displayBanners} />
          </section>

          {visibleContinuePosters.length > 0 ? (
            <section className="pt-8 pb-6">
              <SectionHeader
                title={t("homeContinueWatching")}
                showSeeAll
                seeAllHref="/my-library"
                seeAllLabel={t("sectionSeeAll")}
                scrollRef={continueRailRef}
              />
              <PosterScrollRail
                posters={visibleContinuePosters}
                gutter="sm"
                scrollRef={continueRailRef}
              />
            </section>
          ) : null}

          <HomeGenreRails
            movies={movies}
            curatedRails={genreRails}
            ownedIds={ownedIds}
            isAdmin={isAdmin}
            hasSubscription={hasSubscription}
          />

          {libraryPosters.length > 0 ? (
            <section className="pt-8 pb-12">
              <SectionHeader
                title={t("homeLibrarySpotlight")}
                showSeeAll
                seeAllHref="/my-library"
                seeAllLabel={t("sectionSeeAll")}
                scrollRef={libraryRailRef}
              />
              <PosterScrollRail posters={libraryPosters} gutter="sm" scrollRef={libraryRailRef} />
            </section>
          ) : null}
        </>
      )}
    </PageShell>
  );
}
