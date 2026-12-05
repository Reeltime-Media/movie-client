import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { WatchPageClient } from "@/components/watch/WatchPageClient";
import { PageShell } from "@/components/layout/PageShell";
import { posterUrl } from "@/lib/api/core";
import { getMovie } from "@/lib/api/movies";
import { buildMediaMetadata, formatMediaTitle } from "@/lib/seo";

export const revalidate = 300;

type WatchPageProps = {
  searchParams: Promise<{ slug?: string }>;
};

const loadMovie = cache(async (slug: string) =>
  slug.length > 0 ? getMovie(slug).catch(() => null) : null,
);

export async function generateMetadata({ searchParams }: WatchPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await searchParams;
  const slug = rawSlug?.trim() ?? "";
  const movie = await loadMovie(slug);
  if (!movie) return { title: "Watch" };

  return buildMediaMetadata({
    title: formatMediaTitle(movie.title, movie.title_km),
    description: movie.description,
    imageUrl: posterUrl(movie.banner_key ?? movie.poster_key, movie.updated_at),
    canonicalPath: `/watch?slug=${encodeURIComponent(movie.slug)}`,
    type: "video.movie",
  });
}

export default async function WatchPage({ searchParams }: WatchPageProps) {
  const { slug: rawSlug } = await searchParams;
  const slug = rawSlug?.trim() ?? "";

  const initialMovie = await loadMovie(slug);

  return (
    <Suspense
      fallback={
        <PageShell fullWidth>
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-brand" />
          </div>
        </PageShell>
      }
    >
      <WatchPageClient slug={slug} initialMovie={initialMovie} />
    </Suspense>
  );
}
