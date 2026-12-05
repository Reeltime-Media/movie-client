import { Suspense } from "react";
import { PodcastPageSkeleton } from "@/components/layout/skeletons/PageSkeletons";
import { PodcastView } from "@/components/podcast/PodcastView";
import { listPodcasts } from "@/lib/api/podcasts";

// Always fresh: new episodes are added in the admin at any time, and a
// prerendered copy would otherwise be served until the next build.
export const dynamic = "force-dynamic";

export default async function PodcastsPage() {
  const result = await listPodcasts({ cache: "no-store" })
    .then((podcasts) => ({ podcasts, loadError: false as const }))
    .catch(() => ({
      podcasts: [] as Awaited<ReturnType<typeof listPodcasts>>,
      loadError: true as const,
    }));

  return (
    <Suspense fallback={<PodcastPageSkeleton />}>
      <PodcastView podcasts={result.podcasts} loadError={result.loadError} />
    </Suspense>
  );
}
