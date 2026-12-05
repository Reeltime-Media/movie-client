import { movieCardHref } from "@/lib/movie-routes";
import { podcastHeadline, podcastListenHref } from "@/lib/podcast-access";
import type { PosterCardProps } from "@/types/poster-card";
import { posterThumbUrl, posterUrl } from "../core/config";
import {
  findFirstFreeEpisode,
  freeEpisodeWatchHref,
  seasonsHaveFreeEpisodes,
} from "../series/series-free";
import type { ContentListItemRead, SeasonRead, SeriesRead } from "../types";

export type SeriesPosterOptions = {
  hasSubscription?: boolean;
  isAdmin?: boolean;
  /** Unlocked with a one-time series purchase (the Mini plan). */
  owned?: boolean;
  seasons?: SeasonRead[];
};

/** Deterministic gradient palette — cycles by index. */
const GRADIENTS: Array<{ gradient: string; accent: string }> = [
  { gradient: "linear-gradient(155deg, #2a0c10, #6b1419, #0f0608)", accent: "#E50914" },
  { gradient: "linear-gradient(180deg, #14101a, #2c1a3d, #0c0612)", accent: "#b08fd9" },
  { gradient: "linear-gradient(140deg, #1c0d05, #3d1e08, #0f0703)", accent: "#d4a04a" },
  { gradient: "linear-gradient(165deg, #1a0a18, #4a1538, #0a040a)", accent: "#ed7aa6" },
  { gradient: "linear-gradient(180deg, #0a1f30, #040a14, #000000)", accent: "#5cb8d4" },
  { gradient: "linear-gradient(180deg, #1a1a08, #404010, #0a0a04)", accent: "#d4cc5c" },
  { gradient: "linear-gradient(180deg, #0e3d20, #04140a, #000000)", accent: "#5cd49a" },
  { gradient: "linear-gradient(180deg, #1a0e08, #421a08, #0a0604)", accent: "#e8965c" },
  { gradient: "linear-gradient(160deg, #07151a, #11323a, #030a0c)", accent: "#5cb8d4" },
  { gradient: "linear-gradient(155deg, #0a0f1f, #141a3d, #06070f)", accent: "#7c8bff" },
];

function pick(index: number) {
  return GRADIENTS[index % GRADIENTS.length];
}

export function movieToPoster(
  movie: ContentListItemRead,
  index = 0,
  ownedIds?: Set<string>,
  isAdmin = false,
  hasSubscription = false,
): PosterCardProps {
  const { gradient, accent } = pick(index);
  const isFree = !movie.price_usd || parseFloat(movie.price_usd) === 0;
  // Every subscription plan is marketed as "access to all movies" (see
  // lib/pricing-tiers.ts), so a subscriber counts as owning every paid movie
  // too, not just series episodes.
  const isOwned = isFree || ownedIds?.has(movie.id) || isAdmin || hasSubscription;
  const price =
    !isFree && movie.price_usd
      ? `$${parseFloat(movie.price_usd).toFixed(2)}`
      : null;

  return {
    contentId: movie.id,
    imageSrc:
      posterThumbUrl(movie.poster_key, 400, movie.updated_at) ??
      posterUrl(movie.poster_key, movie.updated_at),
    posterTitle: movie.title.toUpperCase(),
    titleBelow: movie.title,
    // Always pass a string or null (never undefined) so SSR/client props match.
    titleKm: typeof movie.title_km === "string" && movie.title_km.trim()
      ? movie.title_km.trim()
      : null,
    posterGradient: gradient,
    accentColor: accent,
    badge: isOwned && !isFree ? { kind: "owned", label: "OWNED" } : { kind: "none" },
    entitlement: isOwned || !price ? { kind: "none" } : { kind: "price", value: price },
    watchHref: movieCardHref(movie, Boolean(isOwned), isAdmin),
    year: movie.release_year,
    rating: movie.rating,
    flipActions: true,
    trailerUrl: movie.trailer_url ?? null,
  };
}

export function seriesToPoster(
  series: SeriesRead,
  index = 0,
  options?: boolean | SeriesPosterOptions,
): PosterCardProps {
  const { gradient, accent } = pick(index);
  const opts: SeriesPosterOptions =
    typeof options === "boolean" ? { hasSubscription: options } : (options ?? {});
  const hasSubscription = Boolean(opts.hasSubscription) || Boolean(opts.isAdmin);
  const owned = Boolean(opts.owned);
  const seasons = opts.seasons ?? [];
  const firstFree = findFirstFreeEpisode(seasons);
  // Prefer concrete free-episode coords when seasons were prefetched; otherwise
  // trust the list payload's free_episode_count (avoids N+1 episode fetches).
  const hasFreeEpisodes =
    firstFree !== null ||
    seasonsHaveFreeEpisodes(seasons) ||
    (series.free_episode_count ?? 0) > 0;

  let watchLabel = "View series";
  let watchHref = `/watch/series/${series.slug}/1/1`;

  if (hasSubscription || owned) {
    watchLabel = "Watch";
  } else if (firstFree) {
    watchLabel = "Watch now";
    watchHref = freeEpisodeWatchHref(series.slug, firstFree);
  } else if (hasFreeEpisodes) {
    watchLabel = "Watch now";
  } else {
    watchLabel = "View series";
  }

  return {
    imageSrc:
      posterThumbUrl(series.poster_key, 400, series.updated_at) ??
      posterUrl(series.poster_key, series.updated_at),
    posterTitle: series.title.toUpperCase(),
    titleBelow: series.title,
    titleKm: typeof series.title_km === "string" && series.title_km.trim()
      ? series.title_km.trim()
      : null,
    posterGradient: gradient,
    accentColor: accent,
    badge: owned ? { kind: "owned", label: "OWNED" } : { kind: "hd", label: "HD" },
    subtitle: { text: "A SERIES", color: accent },
    entitlement: hasSubscription ? { kind: "subscribed", value: "Subscribed" } : { kind: "none" },
    watchLabel,
    watchHref,
    year: series.release_year,
    rating: series.rating,
  };
}

export type PodcastPosterOptions = {
  isEntitled?: boolean;
  subscribedLabel?: string;
  onSelect?: () => void;
};

/**
 * Maps a podcast episode to the shared poster-card shape so `/podcasts` matches `/movies`.
 * Entitled episodes link straight to `/podcasts/[slug]`; locked ones keep `onSelect`
 * so clicking opens the no-access pop-up instead of navigating.
 */
export function podcastToPoster(
  podcast: ContentListItemRead,
  index = 0,
  options: PodcastPosterOptions = {},
): PosterCardProps {
  const { gradient, accent } = pick(index);
  const {
    isEntitled = false,
    subscribedLabel = "Subscribed",
    onSelect,
  } = options;
  const locked = !podcast.is_free && !isEntitled;
  const headline = podcastHeadline(podcast);
  const hasSeparateKm = Boolean(headline.eyebrow && podcast.title_km?.trim());
  const titleKm = hasSeparateKm ? headline.title : null;
  const titleBelow = hasSeparateKm && headline.eyebrow ? headline.eyebrow : headline.title;
  const metaParts = [
    podcast.runtime?.trim() || null,
    podcast.release_year ? String(podcast.release_year) : null,
  ].filter(Boolean);

  return {
    contentId: podcast.id,
    imageSrc:
      posterThumbUrl(podcast.poster_key, 400, podcast.updated_at) ??
      posterUrl(podcast.poster_key, podcast.updated_at),
    imageAlt: "",
    posterTitle: podcast.title.toUpperCase(),
    titleBelow,
    titleKm,
    posterGradient: gradient,
    accentColor: accent,
    badge: podcast.is_free ? { kind: "free", label: "FREE" } : { kind: "none" },
    entitlement:
      !podcast.is_free && isEntitled
        ? { kind: "subscribed", value: subscribedLabel }
        : { kind: "none" },
    watchHref: !locked ? podcastListenHref(podcast.slug) : undefined,
    year: podcast.release_year,
    metaText: metaParts.length > 0 ? metaParts.join(" · ") : null,
    rating: podcast.rating,
    onSelect: locked ? onSelect : undefined,
    locked,
    fallbackIcon: "mic",
  };
}
