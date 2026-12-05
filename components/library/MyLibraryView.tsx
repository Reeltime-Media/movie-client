"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CSSProperties, ElementType } from "react";
import { Camera, Crown, CreditCard, Heart, Lock, ShoppingBag } from "lucide-react";
import { UserAvatar } from "@/components/auth/UserAvatar";
import { PosterCard } from "@/components/catalog/PosterCard";
import { PageShell } from "@/components/layout/PageShell";
import { useFavorites } from "@/components/providers/FavoritesProvider";
import { useI18n } from "@/components/providers/LocaleProvider";
import { getMe } from "@/lib/api/auth";
import { listFavorites } from "@/lib/api/favorites";
import { listOwnedMovies, listPurchasedSeries } from "@/lib/api/purchases";
import {
  hasActiveSubscription,
  listMySubscriptions,
  isSubscriptionActive,
} from "@/lib/api/subscriptions";
import { movieToPoster, seriesToPoster } from "@/lib/api/mappers";
import { isAdminUser } from "@/lib/auth/is-admin";
import { useAuth } from "@/hooks/auth/use-auth";
import { swallow } from "@/lib/log";
import { getUserSnapshot, saveUserSnapshot } from "@/lib/user-session";
import type { TranslationKey } from "@/lib/i18n";
import type { ContentListItemRead, SeriesRead, SubscriptionRead, UserRead } from "@/lib/api/types";
import type { PosterCardProps } from "@/types/poster-card";

type LibraryTab = "owned" | "favourites";

const tabs: { id: LibraryTab; labelKey: TranslationKey; icon: ElementType }[] = [
  { id: "owned", labelKey: "libraryOwned", icon: ShoppingBag },
  { id: "favourites", labelKey: "libraryFavourites", icon: Heart },
];

/** Known plan codes get a curated crown color; anything else falls back to a deterministic hash. */
const KNOWN_PLAN_ACCENTS: Record<string, string> = {
  premium_annual: "text-warning",
  standard_monthly: "text-orange-500",
  basic_monthly: "text-pink-500",
};
const PLAN_ACCENTS = ["text-warning", "text-brand", "text-pink-500", "text-orange-500", "text-slate-300"];
function planAccentClass(planCode: string): string {
  if (KNOWN_PLAN_ACCENTS[planCode]) return KNOWN_PLAN_ACCENTS[planCode];
  let hash = 0;
  for (let i = 0; i < planCode.length; i += 1) hash = (hash + planCode.charCodeAt(i) * 17) % PLAN_ACCENTS.length;
  return PLAN_ACCENTS[hash];
}
function planDisplayName(planCode: string): string {
  return planCode
    .split(/[_-]/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}
function formatExpiry(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US");
}

function StatusBadge({ active, isAdmin }: { active: boolean; isAdmin: boolean }) {
  const { t } = useI18n();
  return active ? (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-success">
      <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
      {t("libraryStatusActive")}
    </span>
  ) : isAdmin ? (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-text-muted">
      {t("libraryStatusAdmin")}
      <Crown size={11} aria-hidden />
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-text-muted">
      {t("libraryStatusLocked")}
      <Lock size={11} aria-hidden />
    </span>
  );
}

function SubscriptionCard({ subscription }: { subscription: SubscriptionRead }) {
  const { t } = useI18n();
  return (
    <div className="flex min-w-[180px] flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">
        {t("librarySubscriptionLabel")}
      </span>
      <div className="flex items-center gap-2">
        <Crown size={16} className={planAccentClass(subscription.plan)} aria-hidden />
        <span className="text-[13px] font-bold text-text">{planDisplayName(subscription.plan)}</span>
      </div>
      <span className="text-[11px] text-text-muted">
        {t("libraryExpirePrefix")} {formatExpiry(subscription.current_period_end)}
      </span>
    </div>
  );
}

function UnlockCard() {
  const { t } = useI18n();
  return (
    <div className="flex min-w-[220px] flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3.5">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
          <Crown size={15} aria-hidden />
        </span>
        <span className="text-[13px] font-bold text-text">{t("libraryUnlockTitle")}</span>
      </div>
      <p className="text-[11px] leading-relaxed text-text-muted">{t("libraryUnlockDesc")}</p>
      <a
        href="/pricing"
        className="mt-1 inline-flex items-center justify-center rounded-md bg-brand px-3 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-brand-hover"
      >
        {t("libraryViewPlans")}
      </a>
    </div>
  );
}

function PaymentMethodCard() {
  const { t } = useI18n();
  return (
    <div className="flex min-w-[200px] flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-text-muted">
        <CreditCard size={15} aria-hidden />
      </span>
      <span className="text-[13px] font-bold text-text">{t("libraryNoPaymentMethod")}</span>
      <p className="text-[11px] leading-relaxed text-text-muted">{t("libraryAddPaymentHint")}</p>
    </div>
  );
}

const EMPTY_CONTENT: Record<
  LibraryTab,
  { Icon: ElementType; heading: string; body: string; ctaHref: string; cta: string }
> = {
  owned: {
    Icon: ShoppingBag,
    heading: "No owned titles yet",
    body: "Purchase movies or unlock series to find them here.",
    ctaHref: "/movies",
    cta: "Browse movies",
  },
  favourites: {
    Icon: Heart,
    heading: "No favourites yet",
    body: "Add any movie or series to your favourites to see it here.",
    ctaHref: "/movies",
    cta: "Browse movies",
  },
};

function EmptyState({ tab }: { tab: LibraryTab }) {
  const { Icon, heading, body, ctaHref, cta } = EMPTY_CONTENT[tab];
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-elevated">
        <Icon size={28} className="text-border-hover" aria-hidden />
      </div>
      <h3 className="mt-5 text-[15px] font-bold text-text">{heading}</h3>
      <p className="mt-2 max-w-[24ch] text-[13px] leading-relaxed text-text-muted">{body}</p>
      <a
        href={ctaHref}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-brand-hover"
      >
        {cta}
      </a>
    </div>
  );
}

type MyLibraryViewProps = {
  /**
   * Public movie catalog, fetched + ISR-cached on the server and passed in.
   * Used to resolve favourite IDs into poster cards without an (uncached,
   * sequential) full-catalog fetch on the client.
   */
  catalogMovies: ContentListItemRead[];
  /** Public series catalog — a favourite's content_id may be a series id. */
  catalogSeries: SeriesRead[];
};

export function MyLibraryView({ catalogMovies, catalogSeries }: MyLibraryViewProps) {
  const router = useRouter();
  const { t } = useI18n();
  const { loggedIn } = useAuth();
  const { favoriteIds } = useFavorites();
  const [activeTab, setActiveTab] = useState<LibraryTab>("owned");
  const [ownedPosters, setOwnedPosters] = useState<PosterCardProps[]>([]);
  const [favoritePosters, setFavoritePosters] = useState<PosterCardProps[]>([]);
  const [ownedCount, setOwnedCount] = useState(0);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [user, setUser] = useState<UserRead | null>(() => getUserSnapshot());
  const [subscriptions, setSubscriptions] = useState<SubscriptionRead[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  // Reset to a fresh loading pass when auth changes (adjust-state-during-render pattern).
  const [prevLoggedIn, setPrevLoggedIn] = useState(loggedIn);
  if (prevLoggedIn !== loggedIn) {
    setPrevLoggedIn(loggedIn);
    setLoadError(null);
    setDataLoading(true);
  }

  useEffect(() => {
    if (!loggedIn) {
      router.replace(`/login?next=${encodeURIComponent("/my-library")}`);
      return;
    }

    let cancelled = false;

    // Only the small, user-specific data is fetched client-side; the public
    // catalog comes from the server (cached) via the `catalogMovies` prop.
    (async () => {
      const [ownedMovies, purchasedSeries, favorites, me, subs] = await Promise.all([
        listOwnedMovies().catch(swallow("my-library: load owned movies", [])),
        listPurchasedSeries().catch(swallow("my-library: load purchased series", [])),
        listFavorites().catch(swallow("my-library: load favorites", [])),
        getMe().catch(swallow("my-library: load user", null)),
        listMySubscriptions().catch(swallow("my-library: load subscriptions", [])),
      ]);

      if (cancelled) return;

      const isAdmin = isAdminUser(me);
      const purchasedIds = new Set(ownedMovies.map((m) => m.id));
      const purchasedSeriesIds = new Set(purchasedSeries.map((p) => p.series_id));
      const hasSubscription = hasActiveSubscription(subs);
      const seriesById = new Map(catalogSeries.map((s) => [s.id, s]));

      // Series unlocked one at a time (Mini plan), newest unlock first. A
      // series missing from the published catalog is skipped, like movies.
      const ownedSeries: SeriesRead[] = [];
      const newestFirst = [...purchasedSeries].sort(
        (a, b) => Date.parse(b.purchased_at) - Date.parse(a.purchased_at),
      );
      for (const { series_id } of newestFirst) {
        const series = seriesById.get(series_id);
        if (series && !ownedSeries.includes(series)) ownedSeries.push(series);
      }
      const ownedList = [
        ...ownedSeries.map((s, i) => seriesToPoster(s, i, { owned: true, hasSubscription, isAdmin })),
        ...ownedMovies.map((m, i) =>
          movieToPoster(m, ownedSeries.length + i, purchasedIds, isAdmin, hasSubscription),
        ),
      ];
      setOwnedCount(ownedList.length);
      setOwnedPosters(ownedList);

      // A favourite is a movie or a series id; keep the API's newest-first order.
      const moviesById = new Map(catalogMovies.map((m) => [m.id, m]));
      const favPosters: PosterCardProps[] = [];
      for (const { content_id } of favorites) {
        const movie = moviesById.get(content_id);
        const series = seriesById.get(content_id);
        const i = favPosters.length;
        if (movie) favPosters.push(movieToPoster(movie, i, purchasedIds, isAdmin, hasSubscription));
        else if (series) {
          const owned = purchasedSeriesIds.has(series.id);
          favPosters.push(seriesToPoster(series, i, { owned, hasSubscription, isAdmin }));
        }
      }
      // Count what can be shown, so an unpublished favourite doesn't leave a
      // non-zero badge over the empty state.
      setFavoriteCount(favPosters.length);
      setFavoritePosters(favPosters);

      if (me) {
        setUser(me);
        saveUserSnapshot(me);
      }
      setSubscriptions(subs);

      setLoadError(null);
      setDataLoading(false);
    })().catch(() => {
      if (!cancelled) {
        setLoadError("Could not load your library. Please try again.");
        setDataLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [router, loggedIn, favoriteIds, catalogMovies, catalogSeries]);

  const activePosters =
    activeTab === "owned" ? ownedPosters : favoritePosters;
  const activeCount = activeTab === "owned" ? ownedCount : favoriteCount;
  const activeSubscriptions = subscriptions.filter(isSubscriptionActive);
  const isAdmin = isAdminUser(user);
  const shortId = user ? user.id.replace(/-/g, "").slice(-8).toUpperCase() : "";

  return (
    <PageShell fullWidth>
      {/* Error banner */}
      {loadError ? (
        <div className="mx-6 mt-4 rounded-md border border-warning/30 bg-warning/10 px-4 py-3 text-[13px] text-warning md:mx-8">
          {loadError}
        </div>
      ) : null}

      {/* Identity + tabs */}
      <div className="border-b border-border px-4 py-5 sm:px-6 sm:py-6 md:px-8">
        {/* Identity + subscription/payment */}
        <div
          className="rt-page-fade-up flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"
          style={{ "--rt-enter-delay": "0ms" } as CSSProperties}
        >
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <UserAvatar name={user?.full_name} email={user?.email} avatarUrl={user?.avatar_url} size="lg" />
              <span
                className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-bg bg-surface-elevated text-text-muted"
                aria-hidden
              >
                <Camera size={11} />
              </span>
            </div>
            <div>
              <h1 className="text-[17px] font-extrabold tracking-tight text-text sm:text-[19px]">
                {user?.full_name ?? user?.email ?? " "}
              </h1>
              <p className="mt-0.5 text-[12px] text-text-muted">{t("libraryWelcome")}</p>
              {user ? <p className="text-[12px] text-text-muted">ID:{shortId}</p> : null}
              <div className="mt-1.5">
                <StatusBadge active={activeSubscriptions.length > 0} isAdmin={isAdmin} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-stretch gap-3">
            {activeSubscriptions.length > 0 ? (
              activeSubscriptions.map((sub) => <SubscriptionCard key={sub.id} subscription={sub} />)
            ) : (
              <UnlockCard />
            )}
            <div className="hidden w-px bg-border sm:block" aria-hidden />
            <PaymentMethodCard />
          </div>
        </div>

        {/* Tab bar */}
        <div
          className="rt-page-fade-up mt-5 flex items-center gap-2"
          role="tablist"
          aria-label={t("libraryTitle")}
          style={{ "--rt-enter-delay": "175ms" } as CSSProperties}
        >
          {tabs.map(({ id, labelKey, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(id)}
                className={[
                  "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-all duration-200",
                  isActive
                    ? "bg-brand text-white shadow-[0_4px_14px_-4px_rgba(229,9,20,0.55)]"
                    : "border border-border bg-surface text-text-muted hover:border-border-hover hover:bg-surface-elevated hover:text-text",
                ].join(" ")}
              >
                <Icon size={14} aria-hidden />
                {t(labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content area */}
      <section className="px-4 pt-5 pb-12 sm:px-6 sm:pt-6 md:px-8 md:pb-14">
        {/* Section header */}
        <div
          className="rt-page-fade-up mb-5 flex items-center gap-3"
          style={{ "--rt-enter-delay": "240ms" } as CSSProperties}
        >
          <span className="h-5 w-0.75 shrink-0 rounded-full bg-brand" aria-hidden />
          <h2 className="text-[15px] font-bold tracking-tight text-text">
            {activeTab === "owned" ? t("libraryOwned") : t("libraryFavourites")}
          </h2>
          {activeCount > 0 && !dataLoading ? (
            <span className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-[11px] font-bold text-text-muted">
              {activeCount}
            </span>
          ) : null}
        </div>

        {/* Grid / skeleton / empty */}
        <div
          className="rt-page-fade-up"
          style={{ "--rt-enter-delay": "295ms" } as CSSProperties}
        >
          {dataLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="aspect-2/3 animate-pulse bg-surface-elevated" />
              ))}
            </div>
          ) : activePosters.length > 0 ? (
            <ul className="m-0 list-none p-0 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {activePosters.map((poster, i) => (
                <li key={`${poster.watchHref ?? "no-href"}-${i}`}>
                  <PosterCard {...poster} imagePriority={i < 6} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState tab={activeTab} />
          )}
        </div>
      </section>
    </PageShell>
  );
}
