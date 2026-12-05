import type { Metadata } from "next";
import { cache } from "react";
import { redirect } from "next/navigation";
import { WatchSeriesClient } from "@/components/watch/WatchSeriesClient";
import { posterUrl } from "@/lib/api/core";
import { getSeries, listEpisodes } from "@/lib/api/series";
import { buildMediaMetadata, formatMediaTitle } from "@/lib/seo";

export const revalidate = 300;

type WatchSeriesPageProps = {
  params: Promise<{ seriesSlug: string; playback?: string[] }>;
};

const loadSeries = cache(async (slug: string) => getSeries(slug).catch(() => null));

export async function generateMetadata({ params }: WatchSeriesPageProps): Promise<Metadata> {
  const { seriesSlug, playback = [] } = await params;
  const series = await loadSeries(seriesSlug);
  if (!series) return { title: "Series" };

  const baseTitle = formatMediaTitle(series.title, series.title_km);
  const season = playback[0];
  const episode = playback[1];
  const title = season && episode ? `${baseTitle} (S${season} E${episode})` : baseTitle;

  return buildMediaMetadata({
    title,
    description: series.description,
    imageUrl: posterUrl(series.banner_key ?? series.poster_key, series.updated_at),
    canonicalPath: `/watch/series/${encodeURIComponent(series.slug)}/1/1`,
    type: "video.tv_show",
  });
}

export default async function WatchSeriesPlaybackPage({ params }: WatchSeriesPageProps) {
  const { seriesSlug, playback = [] } = await params;

  // Default to S1 E1 so the client never has to bounce through a blank state.
  if (playback.length === 0) {
    redirect(`/watch/series/${seriesSlug}/1/1`);
  }

  // Public catalog data — fetched (and cached, via `revalidate`) on the server so
  // the shell, episode list and metadata paint immediately. Entitlement and the
  // tokenized stream URL still resolve client-side (they need the auth token).
  const [series, seasons] = await Promise.all([
    loadSeries(seriesSlug),
    listEpisodes(seriesSlug).catch(() => [] as Awaited<ReturnType<typeof listEpisodes>>),
  ]);

  return (
    <WatchSeriesClient
      seriesSlug={seriesSlug}
      playback={playback}
      initialSeries={series}
      initialSeasons={seasons}
    />
  );
}
