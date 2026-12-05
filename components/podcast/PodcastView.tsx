"use client";

import { ChevronLeft, ChevronRight, Lock, Mic } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GenreFilterSelect } from "@/components/catalog/GenreFilterSelect";
import { PageSearchBar } from "@/components/catalog/PageSearchBar";
import { PosterCard } from "@/components/catalog/PosterCard";
import { PageShell } from "@/components/layout/PageShell";
import { PodcastAccessModal } from "@/components/podcast/PodcastAccessModal";
import { useI18n } from "@/components/providers/LocaleProvider";
import { CdnImage } from "@/components/ui/CdnImage";
import { useAuth } from "@/hooks/auth/use-auth";
import { useUser } from "@/hooks/auth/use-user";
import { posterThumbUrl } from "@/lib/api/core";
import { podcastToPoster } from "@/lib/api/mappers";
import { hasActiveSubscription, listMySubscriptions } from "@/lib/api/subscriptions";
import type { ContentListItemRead } from "@/lib/api/types";
import { isAdminUser } from "@/lib/auth/is-admin";
import {
  collectGenreLabels,
  genreKeyFromLabel,
  matchesGenreLabel,
  matchesSearch,
} from "@/lib/catalog-filter";
import { swallow } from "@/lib/log";
import {
  podcastHeadline,
  podcastListenHref,
  podcastLockReason,
  type PodcastLockReason,
} from "@/lib/podcast-access";
import { pageTitleOnHeroClassName } from "@/lib/ui/page-title";

const COLS = 5;
const ROWS = 4;
const PAGE_SIZE = COLS * ROWS; // 20
const TOP_COUNT = 10;
const ALL_GENRES = "";

type PodcastViewProps = {
  podcasts: ContentListItemRead[];
  /** True when the server failed to load the catalog (not a successful empty list). */
  loadError?: boolean;
};

type LockedSelection = {
  podcast: ContentListItemRead;
  reason: PodcastLockReason;
};

function Top10PodcastsSidebar({
  podcasts,
  isEntitled,
  onLockedSelect,
}: {
  podcasts: ContentListItemRead[];
  isEntitled: (podcast: ContentListItemRead) => boolean;
  onLockedSelect: (podcast: ContentListItemRead) => void;
}) {
  const { t } = useI18n();
  const top10 = podcasts.slice(0, TOP_COUNT);

  return (
    <aside id="podcast-dock" className="hidden w-72 shrink-0 lg:block xl:w-80">
      <div className="sticky top-24 border border-border bg-surface p-4">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-5 w-1.5 rounded-full bg-brand" aria-hidden />
          <h2 className="text-[15px] font-bold tracking-tight text-text">{t("podcastTop10Title")}</h2>
        </div>
        <ol className="m-0 list-none space-y-1 p-0">
          {top10.map((podcast) => {
            const headline = podcastHeadline(podcast);
            const thumb = posterThumbUrl(podcast.poster_key, 400, podcast.updated_at);
            const entitled = isEntitled(podcast);
            const locked = !podcast.is_free && !entitled;

            const inner = (
              <>
                <div className="relative h-20 w-14 shrink-0 overflow-hidden bg-surface-elevated">
                  {thumb ? (
                    <CdnImage
                      src={thumb}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 grid place-items-center text-text-muted" aria-hidden>
                      <Mic size={18} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-text transition-colors group-hover:text-brand">
                    {headline.title}
                  </p>
                  {headline.eyebrow ? (
                    <p className="mt-0.5 truncate text-[11px] text-text-muted">{headline.eyebrow}</p>
                  ) : null}
                  <div className="mt-1 flex items-center gap-2 text-[12px] text-text-muted">
                    {podcast.runtime ? (
                      <span>{podcast.runtime}</span>
                    ) : podcast.release_year ? (
                      <span>{podcast.release_year}</span>
                    ) : null}
                    {podcast.is_free ? (
                      <span className="text-[11px] font-semibold text-success">{t("podcastFree")}</span>
                    ) : locked ? (
                      <Lock size={11} className="text-text-disabled" aria-hidden />
                    ) : null}
                  </div>
                </div>
              </>
            );

            const rowClass =
              "group flex w-full cursor-pointer items-center gap-4 rounded-lg px-3 py-3 text-left transition-colors hover:bg-surface-elevated";

            return (
              <li key={podcast.id}>
                {entitled ? (
                  <Link href={podcastListenHref(podcast.slug)} className={rowClass}>
                    {inner}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => onLockedSelect(podcast)}
                    className={rowClass}
                  >
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}

export function PodcastView({ podcasts, loadError = false }: PodcastViewProps) {
  const { t } = useI18n();
  const router = useRouter();
  const { loggedIn } = useAuth();
  const { user } = useUser();
  const isAdmin = isAdminUser(user);
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [lockedSelection, setLockedSelection] = useState<LockedSelection | null>(null);
  const [activeGenre, setActiveGenre] = useState(ALL_GENRES);
  const [freeOnly, setFreeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  // Gated on loggedIn so a logout never leaves stale subscriber access on cards.
  const hasSubscription = loggedIn && subscriptionActive;

  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    listMySubscriptions()
      .catch(swallow("podcasts: load subscriptions", []))
      .then((subs) => {
        if (!cancelled) setSubscriptionActive(hasActiveSubscription(subs));
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  const isEntitled = useCallback(
    (podcast: ContentListItemRead) =>
      podcastLockReason({ isFree: podcast.is_free, loggedIn, hasSubscription, isAdmin }) === null,
    [loggedIn, hasSubscription, isAdmin],
  );

  const openAccessPopup = useCallback(
    (podcast: ContentListItemRead) => {
      setLockedSelection({
        podcast,
        reason: loggedIn ? "subscribe" : "signin",
      });
    },
    [loggedIn],
  );

  const genreOptions = useMemo(() => {
    const labels = collectGenreLabels(podcasts);
    return [
      { value: ALL_GENRES, label: t("genreAll") },
      ...labels.map((label) => {
        const knownKey = genreKeyFromLabel(label);
        return {
          value: label,
          label: knownKey !== "genreAll" ? t(knownKey) : label,
        };
      }),
    ];
  }, [podcasts, t]);

  const filteredPodcasts = useMemo(
    () =>
      podcasts.filter(
        (p) =>
          matchesSearch(p, searchQuery) &&
          matchesGenreLabel(p, activeGenre || null) &&
          (!freeOnly || p.is_free),
      ),
    [podcasts, searchQuery, activeGenre, freeOnly],
  );

  const totalPages = Math.max(1, Math.ceil(filteredPodcasts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagePodcasts = filteredPodcasts.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || activeGenre !== ALL_GENRES || freeOnly;
  const hasFreeAndPaid =
    podcasts.some((p) => p.is_free) && podcasts.some((p) => !p.is_free);
  const hasLockedEpisodes = podcasts.some(
    (podcast) => !podcast.is_free && !isEntitled(podcast),
  );
  const episodeCount = useMemo(
    () => t("podcastEpisodeCount").replace("{count}", String(filteredPodcasts.length)),
    [filteredPodcasts.length, t],
  );

  return (
    <PageShell fullWidth>
      {/* Hero header — horror podcast atmosphere */}
      <div className="relative rt-full-bleed shrink-0 overflow-hidden border-b border-border min-h-36 sm:min-h-48 md:min-h-60">
        <Image
          src="/asset/podcast-hero.jpg"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
          className="pointer-events-none object-cover object-center"
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-black/80 via-black/45 to-black/20" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-black/75 via-black/30 to-transparent" />
        <div className="relative z-1 flex min-h-[inherit] flex-col justify-end px-4 py-5 sm:px-6 sm:py-7 md:px-8 md:pb-10">
          <h1
            className={["rt-page-fade-up max-w-[20ch]", pageTitleOnHeroClassName].join(" ")}
            style={{ "--rt-enter-delay": "55ms" } as CSSProperties}
          >
            {t("podcastHeroTitle")}
          </h1>
          <p
            className="rt-page-fade-up mt-2 max-w-xl text-[13px] leading-relaxed text-white/80"
            style={{ "--rt-enter-delay": "110ms" } as CSSProperties}
          >
            {t("podcastHeroDesc")}
          </p>
        </div>
      </div>

      {/* Search + filter */}
      <div
        className="rt-page-fade-up relative z-10 border-b border-border px-4 py-3 sm:px-6 sm:py-4 md:px-8"
        style={{ "--rt-enter-delay": "240ms" } as CSSProperties}
      >
        <div className="flex w-full flex-col gap-3 sm:w-[60%] sm:flex-row sm:items-center">
          <PageSearchBar
            className="max-w-none min-w-0 flex-1"
            label={t("podcastSearchLabel")}
            placeholder={t("podcastSearchPlaceholder")}
            value={searchQuery}
            onValueChange={(value) => {
              setSearchQuery(value);
              setPage(0);
            }}
            clearLabel={t("searchClearAria")}
          />
          {genreOptions.length > 1 ? (
            <GenreFilterSelect
              className="w-full sm:w-44 sm:shrink-0"
              label={t("moviesFilterGenre")}
              value={activeGenre}
              onChange={(genre) => {
                setActiveGenre(genre);
                setPage(0);
              }}
              options={genreOptions}
            />
          ) : null}
          {hasFreeAndPaid ? (
            <button
              type="button"
              aria-pressed={freeOnly}
              onClick={() => {
                setFreeOnly((v) => !v);
                setPage(0);
              }}
              className={[
                "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-md border px-3.5 py-2 text-[13px] font-semibold transition-colors",
                freeOnly
                  ? "border-brand bg-brand text-white"
                  : "border-border bg-surface text-text-muted hover:border-border-hover hover:bg-surface-elevated hover:text-text",
              ].join(" ")}
            >
              {t("filterFree")}
            </button>
          ) : null}
        </div>
      </div>

      {/* Main layout: poster grid + Top 10 Most Watched sidebar (matches Movies) */}
      {loadError && podcasts.length === 0 ? (
        <div className="px-4 py-10 text-center sm:px-6 md:px-8">
          <p className="text-[14px] font-semibold text-text-muted">{t("catalogLoadError")}</p>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="mt-3 cursor-pointer rounded-md bg-brand px-4 py-2 text-[13px] font-bold text-white hover:bg-brand-hover"
          >
            {t("catalogRetry")}
          </button>
        </div>
      ) : podcasts.length === 0 ? (
        <div className="px-4 py-8 sm:px-6 md:px-8">
          <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-surface px-6 py-16 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-md border border-border bg-surface-elevated text-text-muted">
              <Mic size={22} aria-hidden />
            </div>
            <p className="text-[14px] font-semibold text-text">{t("podcastEmptyTitle")}</p>
            <p className="max-w-sm text-[13px] leading-relaxed text-text-muted">{t("podcastEmptyDesc")}</p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4 px-4 pt-4 pb-8 sm:gap-6 sm:px-6 sm:pt-6 md:px-8">
          {/* Episode grid + pagination */}
          <section
            id="podcast-episodes"
            className="rt-page-fade-up min-w-0 flex-1"
            style={{ "--rt-enter-delay": "320ms" } as CSSProperties}
          >
            {hasActiveFilters && filteredPodcasts.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[14px] font-semibold text-text-muted">{t("searchNoResults")}</p>
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[12px] text-text-muted">
                    {hasLockedEpisodes ? t("podcastLockedHint") : t("podcastSelectPrompt")}
                  </p>
                  <span className="text-[12px] font-medium text-text-muted">{episodeCount}</span>
                </div>

                <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                  {pagePodcasts.map((podcast, i) => {
                    const entitled = isEntitled(podcast);
                    return (
                      <li key={podcast.id}>
                        <PosterCard
                          {...podcastToPoster(podcast, safePage * PAGE_SIZE + i, {
                            isEntitled: entitled,
                            subscribedLabel: t("tvSubscribed"),
                          })}
                          onSelect={entitled ? undefined : () => openAccessPopup(podcast)}
                          imagePriority={i < 5}
                        />
                      </li>
                    );
                  })}
                </ul>

                {totalPages > 1 && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-6">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      disabled={safePage === 0}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-2 text-[12px] font-semibold text-text-muted transition-colors hover:border-border-hover hover:text-text disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronLeft size={14} aria-hidden /> Prev
                    </button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => {
                        const isActive = i === safePage;
                        const isNearby = Math.abs(i - safePage) <= 2;
                        const isEdge = i === 0 || i === totalPages - 1;
                        if (!isNearby && !isEdge) {
                          return i === 1 || i === totalPages - 2 ? (
                            <span key={i} className="px-1 text-[12px] text-text-muted">
                              …
                            </span>
                          ) : null;
                        }
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setPage(i)}
                            className={[
                              "min-w-8 rounded-md px-2.5 py-2 text-[12px] font-semibold transition-colors",
                              isActive
                                ? "bg-brand text-white"
                                : "border border-border bg-surface text-text-muted hover:border-border-hover hover:text-text",
                            ].join(" ")}
                          >
                            {i + 1}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                      disabled={safePage === totalPages - 1}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-2 text-[12px] font-semibold text-text-muted transition-colors hover:border-border-hover hover:text-text disabled:pointer-events-none disabled:opacity-30"
                    >
                      Next <ChevronRight size={14} aria-hidden />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Top 10 Most Watched sidebar */}
          <Top10PodcastsSidebar
            podcasts={podcasts}
            isEntitled={isEntitled}
            onLockedSelect={openAccessPopup}
          />
        </div>
      )}

      {/* No-access pop-up shown only when the user cannot listen */}
      {lockedSelection ? (
        <PodcastAccessModal
          podcast={lockedSelection.podcast}
          reason={lockedSelection.reason}
          onClose={() => setLockedSelection(null)}
        />
      ) : null}
    </PageShell>
  );
}
