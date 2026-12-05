import type { Metadata } from "next";
import { Suspense } from "react";
import { TvPageSkeleton } from "@/components/layout/skeletons/PageSkeletons";
import { TvView } from "@/components/tv/TvView";
import { listTvChannels } from "@/lib/api/tv";
import { swallow } from "@/lib/log";

export const metadata: Metadata = {
  title: "Live TV",
  description: "Stream live Cambodian TV channels on Reeltime Media.",
};

// Not cached/ISR like the movie/series catalog — channel `status` (live vs
// offline) needs to stay fresh on every load. Without an explicit dynamic
// export, Next fully prerenders this route at build time and serves that
// frozen snapshot from the edge cache indefinitely (verified in prod: HTML
// served with `x-vercel-cache: HIT`, `age` in the tens of thousands of
// seconds), so the uncached `fetch` below never actually re-runs.
export const dynamic = "force-dynamic";

export default async function TvPage() {
  const channels = await listTvChannels({ cache: "no-store" }).catch(
    swallow("tv: load channels", []),
  );

  return (
    <Suspense fallback={<TvPageSkeleton />}>
      <TvView channels={channels} />
    </Suspense>
  );
}
