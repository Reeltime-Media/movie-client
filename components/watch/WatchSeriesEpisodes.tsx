"use client";

import { Lock, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { SeriesUnlockCheckoutModal } from "@/components/pay/CheckoutModals";
import { useI18n } from "@/components/providers/LocaleProvider";
import type { SeasonRead } from "@/lib/api/types";
import { contentIdsMatch, findEpisodeByContentId } from "@/lib/watch/series-progress";

const RANGE_SIZE = 40;

export function WatchSeriesEpisodes({
  seriesSlug,
  seriesTitle,
  seasons,
  activeSeason,
  activeEpisode,
  hasSubscription = false,
  isAdmin = false,
  onEpisodeHover,
  lastWatchedEpisodeId = null,
  episodeWatchProgress,
  loggedIn = false,
  className = "",
}: {
  seriesSlug: string;
  seriesTitle: string;
  seasons: SeasonRead[];
  activeSeason: number;
  activeEpisode: number;
  hasSubscription?: boolean;
  isAdmin?: boolean;
  onEpisodeHover?: (episodeId: string) => void;
  /** Most recently watched episode in this series (logged-in viewers). */
  lastWatchedEpisodeId?: string | null;
  /** 0–1 watch progress per episode id (logged-in viewers). */
  episodeWatchProgress?: Map<string, number>;
  loggedIn?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const [checkoutEpisode, setCheckoutEpisode] = useState<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const seasonData = seasons.find((s) => s.season_number === activeSeason);
  const episodes = useMemo(
    () =>
      [...(seasonData?.episodes ?? [])].sort(
        (a, b) => (a.episode_number ?? 0) - (b.episode_number ?? 0),
      ),
    [seasonData],
  );

  const activeIndex = episodes.findIndex((ep) => ep.episode_number === activeEpisode);
  const activePosition = activeIndex >= 0 ? activeIndex + 1 : activeEpisode;
  const totalEpisodes = episodes.length;

  const defaultRangeIndex =
    activeIndex >= 0 ? Math.floor(activeIndex / RANGE_SIZE) : 0;
  const [selectedRange, setSelectedRange] = useState<{
    season: number;
    episode: number;
    index: number;
  }>({
    season: activeSeason,
    episode: activeEpisode,
    index: defaultRangeIndex,
  });

  const activeRangeIndex =
    selectedRange.season === activeSeason && selectedRange.episode === activeEpisode
      ? selectedRange.index
      : defaultRangeIndex;

  const ranges = useMemo(() => {
    const out: Array<{ start: number; end: number; label: string }> = [];
    for (let i = 0; i < totalEpisodes; i += RANGE_SIZE) {
      const start = i;
      const end = Math.min(i + RANGE_SIZE, totalEpisodes);
      const firstEp = episodes[start]?.episode_number ?? start + 1;
      const lastEp = episodes[end - 1]?.episode_number ?? end;
      out.push({ start, end, label: `${firstEp}–${lastEp}` });
    }
    return out;
  }, [episodes, totalEpisodes]);

  // Keep the active tile centered inside its scroll box without scrolling the page.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>("[data-active-ep='1']");
    if (!activeEl) return;
    const targetTop =
      activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
    container.scrollTop = Math.max(0, targetTop);
  }, [activeSeason, activeEpisode, activeRangeIndex]);

  if (seasons.length === 0) return null;

  const safeRangeIndex = Math.min(activeRangeIndex, Math.max(0, ranges.length - 1));
  const currentRange = ranges[safeRangeIndex];
  const visibleEpisodes = currentRange
    ? episodes.slice(currentRange.start, currentRange.end)
    : episodes;

  const headerLabel = t("watchEpisodesProgress")
    .replace("{current}", String(activePosition))
    .replace("{total}", String(totalEpisodes));

  const lastWatchedLocation = lastWatchedEpisodeId
    ? findEpisodeByContentId(seasons, lastWatchedEpisodeId)
    : null;
  const showResumeBanner =
    lastWatchedLocation != null &&
    (lastWatchedLocation.seasonNumber !== activeSeason ||
      lastWatchedLocation.episodeNumber !== activeEpisode);
  const hasLastWatchedInCurrentSeason =
    lastWatchedLocation != null && lastWatchedLocation.seasonNumber === activeSeason;

  return (
    <div className={["flex flex-col gap-2.5", className].filter(Boolean).join(" ")}>
      {seasons.length > 1 ? (
        <nav aria-label={t("watchSeasonLabel")} className="flex flex-wrap gap-1.5">
          {seasons.map((s) => {
            const selected = s.season_number === activeSeason;
            return (
              <Link
                key={s.season_number}
                href={`/watch/series/${seriesSlug}/${s.season_number}/1`}
                aria-current={selected ? "page" : undefined}
                className={[
                  "inline-flex min-h-8 items-center rounded-[4px] px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  selected
                    ? "bg-brand text-white"
                    : "border border-border bg-surface text-text-muted hover:border-border-hover hover:text-text",
                ].join(" ")}
              >
                {t("watchSeasonLabel")} {s.season_number}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {showResumeBanner && lastWatchedLocation ? (
        <Link
          href={`/watch/series/${seriesSlug}/${lastWatchedLocation.seasonNumber}/${lastWatchedLocation.episodeNumber}`}
          className="group flex items-center justify-between gap-2 rounded-[4px] border border-success/35 bg-success/10 px-3.5 py-2.5 text-xs font-semibold text-text transition-colors hover:border-success/60 hover:bg-success/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success text-white">
              <Play size={10} className="ml-0.5 fill-white" aria-hidden />
            </span>
            <span className="truncate">
              {t("watchEpisodeContinueAt")
                .replace("{season}", String(lastWatchedLocation.seasonNumber))
                .replace("{episode}", String(lastWatchedLocation.episodeNumber))}
            </span>
          </span>
          <span className="shrink-0 text-[0.6875rem] font-semibold text-success">
            {t("watchEpisodeLastWatchedShort")}
          </span>
        </Link>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-border/90 bg-surface">
        {/* Clean seamless header */}
        <div className="flex flex-col gap-2.5 border-b border-border/60 px-4 pb-3 pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-4 w-1 shrink-0 rounded-full bg-brand" aria-hidden />
              <p className="truncate text-[0.8125rem] font-bold tracking-tight text-text tabular-nums">
                {headerLabel}
              </p>
            </div>
            {ranges.length === 1 && currentRange ? (
              <span className="shrink-0 rounded-[3px] border border-border bg-surface-elevated/70 px-2 py-0.5 text-[0.6875rem] font-semibold text-text-muted tabular-nums">
                {currentRange.label}
              </span>
            ) : null}
          </div>

          {ranges.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              {ranges.map((range, idx) => {
                const selected = idx === safeRangeIndex;
                return (
                  <button
                    key={range.label}
                    type="button"
                    onClick={() =>
                      setSelectedRange({
                        season: activeSeason,
                        episode: activeEpisode,
                        index: idx,
                      })
                    }
                    className={[
                      "cursor-pointer rounded-[3px] px-2.5 py-1 text-[0.6875rem] font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                      selected
                        ? "bg-brand text-white"
                        : "border border-border bg-surface-elevated/60 text-text-muted hover:border-border-hover hover:text-text",
                    ].join(" ")}
                  >
                    {range.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* 5-column episode grid */}
        <div
          ref={scrollContainerRef}
          className="max-h-[min(68vh,500px)] overflow-y-auto p-4"
        >
          <div className="grid grid-cols-5 gap-2.5">
            {visibleEpisodes.map((ep) => {
              const epNum = ep.episode_number ?? 0;
              const isActive = epNum === activeEpisode;
              const isLastWatched =
                lastWatchedEpisodeId != null && contentIdsMatch(lastWatchedEpisodeId, ep.id);
              const isFree = ep.is_free === true;
              const canWatch = isFree || hasSubscription || isAdmin;
              const watchedFraction = episodeWatchProgress?.get(ep.id) ?? 0;
              const isCompleted = watchedFraction >= 0.95;

              const cellClass = [
                "group relative flex aspect-square min-h-11 cursor-pointer items-center justify-center overflow-hidden rounded-[4px] border text-[0.875rem] font-bold tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                isActive
                  ? "border-brand bg-brand text-white shadow-[0_6px_18px_-6px_rgba(229,9,20,0.75)]"
                  : isLastWatched
                    ? "border-success/65 bg-surface-elevated text-text hover:border-success"
                    : canWatch
                      ? isCompleted
                        ? "border-border/60 bg-surface-elevated/35 text-text-muted hover:border-border-hover hover:text-text"
                        : "border-border/80 bg-surface-elevated/75 text-text hover:border-border-hover hover:bg-surface-elevated"
                      : "border-border/60 bg-surface text-text-muted hover:border-brand/40 hover:text-text",
              ].join(" ");

              const ariaLabel = isLastWatched
                ? `${t("watchEpisodeLabel")} ${epNum}, ${t("watchEpisodeLastWatched")}`
                : `${t("watchEpisodeLabel")} ${epNum}`;

              const inner = (
                <>
                  {isLastWatched ? (
                    <span
                      className={[
                        "absolute top-1.5 h-1.5 w-1.5 rounded-full",
                        isActive
                          ? "bg-success ring-1 ring-white/90"
                          : "bg-success",
                        !canWatch || isActive ? "left-1.5" : "right-1.5",
                      ].join(" ")}
                      aria-hidden
                    />
                  ) : null}

                  {!canWatch ? (
                    <Lock
                      size={10}
                      className={[
                        "absolute right-1.5 top-1.5 transition-colors",
                        isActive
                          ? "text-white/85"
                          : "text-text-disabled group-hover:text-brand",
                      ].join(" ")}
                      aria-hidden
                    />
                  ) : null}

                  <span>{epNum}</span>

                  {watchedFraction > 0 ? (
                    <span
                      className={[
                        "absolute inset-x-0 bottom-0 h-[3px]",
                        isActive ? "bg-black/25" : "bg-border/80",
                      ].join(" ")}
                      aria-hidden
                    >
                      <span
                        className="block h-full bg-success"
                        style={{ width: `${Math.min(100, Math.round(watchedFraction * 100))}%` }}
                      />
                    </span>
                  ) : isActive ? (
                    <span
                      className="absolute bottom-1.5 h-[2.5px] w-3.5 rounded-full bg-white/85"
                      aria-hidden
                    />
                  ) : null}
                </>
              );

              if (canWatch) {
                return (
                  <Link
                    key={ep.id}
                    data-active-ep={isActive ? "1" : undefined}
                    href={`/watch/series/${seriesSlug}/${activeSeason}/${epNum}`}
                    onMouseEnter={onEpisodeHover ? () => onEpisodeHover(ep.id) : undefined}
                    onFocus={onEpisodeHover ? () => onEpisodeHover(ep.id) : undefined}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={ariaLabel}
                    className={cellClass}
                  >
                    {inner}
                  </Link>
                );
              }

              return (
                <button
                  key={ep.id}
                  data-active-ep={isActive ? "1" : undefined}
                  type="button"
                  onClick={() => setCheckoutEpisode(epNum)}
                  aria-label={ariaLabel}
                  className={cellClass}
                >
                  {inner}
                </button>
              );
            })}
          </div>

          {hasLastWatchedInCurrentSeason ? (
            <p className="mt-3.5 flex items-center gap-2 border-t border-border/60 pt-2.5 text-[0.6875rem] font-medium text-text-muted">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden />
              <span>{t("watchEpisodeLastWatched")}</span>
            </p>
          ) : !loggedIn ? (
            <p className="mt-3.5 border-t border-border/60 pt-2.5 text-[0.6875rem] leading-relaxed text-text-muted">
              {t("watchEpisodeProgressSignIn")}
            </p>
          ) : null}
        </div>
      </div>

      {checkoutEpisode !== null ? (
        <SeriesUnlockCheckoutModal
          seriesSlug={seriesSlug}
          title={seriesTitle}
          watchHref={`/watch/series/${seriesSlug}/${activeSeason}/${checkoutEpisode}`}
          onClose={() => setCheckoutEpisode(null)}
        />
      ) : null}
    </div>
  );
}
