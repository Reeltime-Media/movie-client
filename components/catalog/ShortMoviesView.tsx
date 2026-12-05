"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import { GenreFilterSelect } from "@/components/catalog/GenreFilterSelect";
import { PageSearchBar } from "@/components/catalog/PageSearchBar";
import { PosterCard } from "@/components/catalog/PosterCard";
import { CinematicDecor } from "@/components/home/CinematicDecor";
import { PageShell } from "@/components/layout/PageShell";
import { useI18n } from "@/components/providers/LocaleProvider";
import { CdnImage } from "@/components/ui/CdnImage";
import { useAuth } from "@/hooks/auth/use-auth";
import { useUser } from "@/hooks/auth/use-user";
import { seriesToPoster } from "@/lib/api/mappers";
import { hasActiveSubscription, listMySubscriptions } from "@/lib/api/subscriptions";
import type { SeriesRead } from "@/lib/api/types";
import { isAdminUser } from "@/lib/auth/is-admin";
import {
  collectGenreLabels,
  genreKeyFromLabel,
  matchesGenreLabel,
  matchesSearch,
} from "@/lib/catalog-filter";
import { swallow } from "@/lib/log";
import { marketingImages } from "@/lib/marketing-images";
import { pageTitleOnHeroClassName } from "@/lib/ui/page-title";
import type { PosterCardProps } from "@/types/poster-card";

const COLS = 5;
const ROWS = 4;
const PAGE_SIZE = COLS * ROWS; // 20
const TOP_COUNT = 10;
const ALL_GENRES = "";

function Top10Sidebar({ posters }: { posters: PosterCardProps[] }) {
  const { t } = useI18n();
  const top10 = posters.slice(0, TOP_COUNT);
  if (top10.length === 0) return null;

  return (
    <aside id="short-movies-dock" className="hidden w-72 shrink-0 lg:block xl:w-80">
      <div className="sticky top-24 border border-border bg-surface p-4">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-5 w-1.5 rounded-full bg-brand" aria-hidden />
          <h2 className="text-[15px] font-bold tracking-tight text-text">
            {t("shortMoviesTop10Title")}
          </h2>
        </div>
        <ol className="m-0 list-none space-y-1 p-0">
          {top10.map((p, i) => {
            const km = p.titleKm?.trim();
            return (
              <li key={`${p.watchHref ?? "no-href"}-${i}`}>
                <Link
                  href={p.watchHref ?? "#"}
                  className="group flex items-center gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-surface-elevated"
                >
                  <div className="relative h-20 w-14 shrink-0 overflow-hidden bg-surface-elevated">
                    {p.imageSrc ? (
                      <CdnImage
                        src={p.imageSrc}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0" style={{ background: p.posterGradient }} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-text transition-colors group-hover:text-brand">
                      {km || p.titleBelow}
                    </p>
                    {km ? (
                      <p className="mt-0.5 truncate text-[11px] text-text-muted">{p.titleBelow}</p>
                    ) : null}
                    {p.year ? (
                      <p className="mt-1 text-[12px] text-text-muted">{p.year}</p>
                    ) : null}
                    {p.entitlement?.kind === "subscribed" ? (
                      <p className="mt-1 text-[12px] font-semibold text-success">
                        {p.entitlement.value}
                      </p>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}

type ShortMoviesViewProps = {
  seriesList: SeriesRead[];
};

export function ShortMoviesView({ seriesList }: ShortMoviesViewProps) {
  const { t } = useI18n();
  const { loggedIn } = useAuth();
  const { user } = useUser();
  const isAdmin = isAdminUser(user);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [activeGenre, setActiveGenre] = useState(ALL_GENRES);
  const [freeOnly, setFreeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!loggedIn || !seriesList.length) return;
    let cancelled = false;
    listMySubscriptions()
      .catch(swallow("short-movies: load subscriptions", []))
      .then((subs) => {
        if (cancelled) return;
        setHasSubscription(hasActiveSubscription(subs));
      });
    return () => {
      cancelled = true;
    };
  }, [seriesList, loggedIn]);

  const genreOptions = useMemo(() => {
    const labels = collectGenreLabels(seriesList);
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
  }, [seriesList, t]);

  const filteredSeries = useMemo(
    () =>
      seriesList.filter(
        (s) =>
          matchesSearch(s, searchQuery) &&
          matchesGenreLabel(s, activeGenre || null) &&
          (!freeOnly || (s.free_episode_count ?? 0) > 0),
      ),
    [seriesList, searchQuery, activeGenre, freeOnly],
  );

  const allPosters = useMemo(
    () =>
      filteredSeries.map((s) => {
        const index = seriesList.findIndex((row) => row.id === s.id);
        return seriesToPoster(s, index, { hasSubscription, isAdmin });
      }),
    [filteredSeries, seriesList, hasSubscription, isAdmin],
  );

  // Top 10 always uses unfiltered short movies.
  const top10Posters = useMemo(
    () =>
      seriesList
        .slice(0, TOP_COUNT)
        .map((s, i) => seriesToPoster(s, i, { hasSubscription, isAdmin })),
    [seriesList, hasSubscription, isAdmin],
  );

  const totalPages = Math.max(1, Math.ceil(allPosters.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagePosters = allPosters.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || activeGenre !== ALL_GENRES || freeOnly;
  const hasFreeAndPaid =
    seriesList.some((s) => (s.free_episode_count ?? 0) > 0) &&
    seriesList.some((s) => (s.free_episode_count ?? 0) === 0);

  return (
    <PageShell fullWidth>
      <CinematicDecor
        imageSrc={marketingImages.filmProjector}
        imageDescription="Vintage film projector in a dark theater"
        showBrandGlow
        minHeightClass="min-h-36 sm:min-h-48 md:min-h-60"
        contentPaddingClass="px-4 py-5 sm:px-6 sm:py-7 md:px-8 md:pb-10"
        viewportBleed
      >
        <div className="max-w-2xl">
          <h1
            className={["rt-page-fade-up", pageTitleOnHeroClassName].join(" ")}
            style={{ "--rt-enter-delay": "80ms" } as CSSProperties}
          >
            {t("shortMoviesTitle")}
          </h1>
          <p
            className="rt-page-fade-up mt-3 max-w-lg text-[13px] leading-relaxed text-white/80"
            style={{ "--rt-enter-delay": "120ms" } as CSSProperties}
          >
            {t("shortMoviesDesc")}
          </p>
        </div>
      </CinematicDecor>

      {/* Search + filter */}
      <search
        aria-label={t("shortMoviesSearchLabel")}
        className="rt-page-fade-up relative z-10 block border-b border-border px-4 py-3 sm:px-6 sm:py-4 md:px-8"
        style={{ "--rt-enter-delay": "240ms" } as CSSProperties}
      >
        <div className="flex w-full flex-col gap-3 sm:w-[60%] sm:flex-row sm:items-center">
          <PageSearchBar
            className="max-w-none min-w-0 flex-1"
            label={t("shortMoviesSearchLabel")}
            placeholder={t("shortMoviesSearchPlaceholder")}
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
      </search>

      {/* Main layout: grid + Top 10 sidebar */}
      {seriesList.length === 0 ? (
        <section
          className="rt-page-fade-up px-4 py-8 sm:px-6 md:px-8"
          style={{ "--rt-enter-delay": "320ms" } as CSSProperties}
        >
          <p className="py-10 text-center text-[13px] text-text-muted">{t("shortMoviesEmpty")}</p>
        </section>
      ) : (
        <div
          className="rt-page-fade-up flex items-start gap-4 px-4 pt-4 pb-8 sm:gap-6 sm:px-6 sm:pt-6 md:px-8"
          style={{ "--rt-enter-delay": "320ms" } as CSSProperties}
        >
          <section className="min-w-0 flex-1">
            {hasActiveFilters && allPosters.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[14px] font-semibold text-text-muted">
                  {t("searchNoResults")}
                </p>
              </div>
            ) : (
              <>
                <ul
                  role="list"
                  className="m-0 list-none grid grid-cols-2 gap-3 p-0 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5"
                >
                  {pagePosters.map((poster, i) => (
                    <li key={`${poster.watchHref ?? "no-href"}-${i}`}>
                      <PosterCard {...poster} imagePriority={i < 5} />
                    </li>
                  ))}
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

          <Top10Sidebar posters={top10Posters} />
        </div>
      )}
    </PageShell>
  );
}
