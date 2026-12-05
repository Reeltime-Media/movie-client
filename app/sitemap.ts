import type { MetadataRoute } from "next";
import { listMovies } from "@/lib/api/movies";
import { listPodcasts } from "@/lib/api/podcasts";
import { listSeries } from "@/lib/api/series";
import { getSiteUrl } from "@/lib/seo";

export const revalidate = 3600;

function safeDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/movies`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/series`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/short-movies`, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/podcasts`, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/tv`, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/pricing`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/privacy-policy`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${siteUrl}/terms-of-service`, changeFrequency: "monthly", priority: 0.3 },
  ];

  const [movies, seriesList, podcasts] = await Promise.all([
    listMovies().catch(() => []),
    listSeries().catch(() => []),
    listPodcasts().catch(() => []),
  ]);

  const movieRoutes: MetadataRoute.Sitemap = movies
    .filter((m) => Boolean(m.slug))
    .map((m) => ({
      url: `${siteUrl}/watch?slug=${encodeURIComponent(m.slug)}`,
      lastModified: safeDate(m.updated_at),
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  const seriesRoutes: MetadataRoute.Sitemap = seriesList
    .filter((s) => Boolean(s.slug))
    .map((s) => ({
      url: `${siteUrl}/watch/series/${encodeURIComponent(s.slug)}/1/1`,
      lastModified: safeDate(s.updated_at),
      changeFrequency: "weekly",
      priority: 0.7,
    }));

  const podcastRoutes: MetadataRoute.Sitemap = podcasts
    .filter((p) => Boolean(p.slug))
    .map((p) => ({
      url: `${siteUrl}/podcasts/${encodeURIComponent(p.slug)}`,
      lastModified: safeDate(p.updated_at),
      changeFrequency: "weekly",
      priority: 0.6,
    }));

  return [...staticRoutes, ...movieRoutes, ...seriesRoutes, ...podcastRoutes];
}
