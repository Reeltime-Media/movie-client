import { Suspense } from "react";
import { PodcastListenSkeleton } from "@/components/layout/skeletons/PageSkeletons";
import { PodcastListenView } from "@/components/podcast/PodcastListenView";
import { listPodcasts } from "@/lib/api/podcasts";
import { swallow } from "@/lib/log";

export const dynamic = "force-dynamic";

type PodcastListenPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function PodcastListenPage({ params }: PodcastListenPageProps) {
  const { slug: rawSlug } = await params;
  let decodedSlug = rawSlug;
  try {
    decodedSlug = decodeURIComponent(rawSlug);
  } catch {
    decodedSlug = rawSlug;
  }

  const podcasts = await listPodcasts({ cache: "no-store" }).catch(
    swallow("podcasts: load episode", []),
  );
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
