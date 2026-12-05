import type { Metadata } from "next";
import { Suspense } from "react";
import { SeriesView } from "@/components/catalog/SeriesView";
import { CatalogPageSkeleton } from "@/components/layout/skeletons/PageSkeletons";
import { listSeries } from "@/lib/api/series";

export const metadata: Metadata = {
  title: "Series",
  description: "Watch drama and series episodes on Reeltime Media.",
};

// Public catalog is cached/revalidated on the server (ISR). Must be a literal —
// Next statically analyzes this; keep in sync with CATALOG_REVALIDATE_SECONDS.
export const revalidate = 60;

export default async function SeriesPage() {
  // Short movies get their own page (/short-movies) — exclude them here so
  // the same series doesn't show up twice across the two catalogs.
  // Free-episode badges/filters use `free_episode_count` from the list API —
  // do NOT prefetch listEpisodes here (that was an N+1 waterfall).
  const result = await listSeries({ short: false })
    .then((seriesList) => ({ seriesList, loadError: false as const }))
    .catch(() => ({
      seriesList: [] as Awaited<ReturnType<typeof listSeries>>,
      loadError: true as const,
    }));

  return (
    <Suspense fallback={<CatalogPageSkeleton />}>
      <SeriesView seriesList={result.seriesList} loadError={result.loadError} />
    </Suspense>
  );
}
