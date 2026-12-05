import type { Metadata } from "next";
import { Suspense } from "react";
import { MoviesView } from "@/components/catalog/MoviesView";
import { CatalogPageSkeleton } from "@/components/layout/skeletons/PageSkeletons";
import { listMovies } from "@/lib/api/movies";

export const metadata: Metadata = {
  title: "Movies",
  description: "Stream Cambodian and international movies on Reeltime Media.",
};

// Public catalog is cached/revalidated on the server (ISR). Must be a literal —
// Next statically analyzes this; keep in sync with CATALOG_REVALIDATE_SECONDS.
export const revalidate = 60;

export default async function MoviesPage() {
  const result = await listMovies()
    .then((movies) => ({ movies, loadError: false as const }))
    .catch(() => ({ movies: [] as Awaited<ReturnType<typeof listMovies>>, loadError: true as const }));

  return (
    <Suspense fallback={<CatalogPageSkeleton />}>
      <MoviesView movies={result.movies} loadError={result.loadError} />
    </Suspense>
  );
}
