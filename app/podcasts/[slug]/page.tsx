import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { PodcastListenSkeleton } from "@/components/layout/skeletons/PageSkeletons";
import { PodcastListenView } from "@/components/podcast/PodcastListenView";
import { posterUrl } from "@/lib/api/core";
import { listPodcasts } from "@/lib/api/podcasts";
import { swallow } from "@/lib/log";
import { buildMediaMetadata, formatMediaTitle } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PodcastListenPageProps = {
  params: Promise<{ slug: string }>;
};

const loadPodcasts = cache(async () =>
  listPodcasts({ cache: "no-store" }).catch(swallow("podcasts: load episode", [])),
);

function decodeSlug(rawSlug: string): string {
  try {
    return decodeURIComponent(rawSlug);
  } catch {
    return rawSlug;
  }
}

export async function generateMetadata({ params }: PodcastListenPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const decoded = decodeSlug(rawSlug);
  const podcasts = await loadPodcasts();
  const podcast = podcasts.find((p) => p.slug === rawSlug || p.slug === decoded) ?? null;
  if (!podcast) return { title: "Podcast" };

  return buildMediaMetadata({
    title: formatMediaTitle(podcast.title, podcast.title_km),
    description: podcast.description,
    imageUrl: posterUrl(podcast.banner_key ?? podcast.poster_key, podcast.updated_at),
    canonicalPath: `/podcasts/${encodeURIComponent(podcast.slug)}`,
    type: "video.other",
  });
}

export default async function PodcastListenPage({ params }: PodcastListenPageProps) {
  const { slug: rawSlug } = await params;
  const decodedSlug = decodeSlug(rawSlug);

  const podcasts = await loadPodcasts();
  const podcast =
    podcasts.find((p) => p.slug === rawSlug || p.slug === decodedSlug) ?? null;
  const moreEpisodes = podcast
    ? podcasts.filter((p) => p.id !== podcast.id)
    : podcasts;

  return (
    <Suspense fallback={<PodcastListenSkeleton />}>
      <PodcastListenView
        key={podcast?.id ?? rawSlug}
        podcast={podcast}
        moreEpisodes={moreEpisodes}
      />
    </Suspense>
  );
}
