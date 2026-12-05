import { PageShell } from "@/components/layout/PageShell";

/** A single shimmering poster tile (2:3), matching the real poster grid. */
function PosterTile() {
  return <div className="aspect-2/3 animate-pulse bg-surface-elevated" />;
}

/** Responsive poster grid skeleton — mirrors the catalog grid breakpoints. */
function PosterGridSkeleton({ count = 20 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <PosterTile key={i} />
      ))}
    </div>
  );
}

/** A horizontal poster rail skeleton (section header + a row of tiles). */
function RailSkeleton() {
  return (
    <section className="px-4 py-4 sm:px-6 md:px-8">
      <div className="mb-4 flex items-center gap-3">
        <span className="h-5 w-0.75 shrink-0 rounded-full bg-surface-elevated" aria-hidden />
        <div className="h-4 w-40 animate-pulse rounded bg-surface-elevated" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="w-32 shrink-0 sm:w-36 md:w-40">
            <PosterTile />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Loading skeleton for the catalog routes (movies / series). */
export function CatalogPageSkeleton() {
  return (
    <PageShell fullWidth>
      {/* Hero header band */}
      <div className="relative rt-full-bleed shrink-0 overflow-hidden border-b border-border min-h-36 bg-surface sm:min-h-48 md:min-h-60" />

      {/* Filters row */}
      <div className="flex items-center gap-3 px-4 py-4 sm:px-6 md:px-8">
        <div className="h-9 w-40 animate-pulse rounded-md bg-surface-elevated" />
        <div className="h-9 w-28 animate-pulse rounded-md bg-surface-elevated" />
      </div>

      {/* Poster grid */}
      <div className="px-4 pb-12 sm:px-6 md:px-8">
        <PosterGridSkeleton />
      </div>
    </PageShell>
  );
}

/** Loading skeleton for the live TV route (hero + a grid of 16:9 channel tiles). */
export function TvPageSkeleton() {
  return (
    <PageShell fullWidth>
      {/* Hero band */}
      <div className="relative rt-full-bleed shrink-0 overflow-hidden border-b border-border min-h-[220px] bg-surface sm:min-h-[260px] md:min-h-[300px]" />

      {/* Channel grid */}
      <div className="px-4 py-6 sm:px-6 md:px-8">
        <div className="mb-4 h-5 w-32 animate-pulse rounded bg-surface-elevated" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-md bg-surface-elevated" />
          ))}
        </div>
      </div>
    </PageShell>
  );
}

/** Loading skeleton for the podcasts route (mirrors CatalogPageSkeleton + Top 10 sidebar). */
export function PodcastPageSkeleton() {
  return (
    <PageShell fullWidth>
      {/* Hero header band */}
      <div className="relative rt-full-bleed shrink-0 overflow-hidden border-b border-border min-h-36 bg-surface sm:min-h-48 md:min-h-60" />

      {/* Filters row */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-6 sm:py-4 md:px-8">
        <div className="h-11 w-full max-w-md animate-pulse rounded-md bg-surface-elevated" />
        <div className="hidden h-11 w-40 animate-pulse rounded-md bg-surface-elevated sm:block" />
      </div>

      {/* Poster grid + Top 10 sidebar placeholder */}
      <div className="flex items-start gap-4 px-4 pt-4 pb-12 sm:gap-6 sm:px-6 sm:pt-6 md:px-8">
        <div className="min-w-0 flex-1 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 15 }).map((_, i) => (
            <PosterTile key={i} />
          ))}
        </div>
        <div className="hidden h-[36rem] w-72 shrink-0 animate-pulse border border-border bg-surface-elevated lg:block xl:w-80" />
      </div>
    </PageShell>
  );
}

/** Loading skeleton for the podcast listen route (`/podcasts/[slug]`). */
export function PodcastListenSkeleton() {
  return (
    <PageShell fullWidth>
      <div className="border-b border-border px-4 py-6 sm:px-6 sm:py-8 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-5 h-4 w-28 animate-pulse rounded bg-surface-elevated" />
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
            <div className="aspect-2/3 w-36 shrink-0 animate-pulse rounded-md bg-surface-elevated sm:w-44 md:w-48" />
            <div className="min-w-0 flex-1 space-y-4">
              <div className="h-8 w-72 max-w-full animate-pulse rounded bg-surface-elevated" />
              <div className="h-4 w-44 animate-pulse rounded bg-surface-elevated" />
              <div className="h-32 w-full animate-pulse rounded-xl bg-surface-elevated" />
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:px-8">
        <div className="mb-4 h-5 w-40 animate-pulse rounded bg-surface-elevated" />
        <PosterGridSkeleton count={5} />
      </div>
    </PageShell>
  );
}

/** Loading skeleton for the home route (hero + a couple of rails). */
export function HomePageSkeleton() {
  return (
    <PageShell fullWidth footer>
      {/* Hero band */}
      <div className="relative rt-full-bleed overflow-hidden border-b border-border bg-surface h-[420px] sm:h-[480px]" />

      {/* Rails */}
      <div className="mx-auto w-full max-w-6xl">
        <RailSkeleton />
        <RailSkeleton />
      </div>
    </PageShell>
  );
}
