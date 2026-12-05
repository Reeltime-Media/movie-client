import { describe, expect, it } from "vitest";
import { movieToPoster, podcastToPoster, seriesToPoster } from "@/lib/api/mappers";
import type { ContentListItemRead, SeriesRead } from "@/lib/api/types";

const paidMovie = (over: Partial<ContentListItemRead> = {}): ContentListItemRead => ({
  id: "movie-1",
  type: "single",
  slug: "the-last-drive",
  title: "The Last Drive",
  title_km: null,
  description: null,
  genres: ["Action"],
  poster_key: null,
  banner_key: null,
  price_usd: "4.99",
  rating: null,
  runtime: null,
  release_year: 2026,
  is_free: false,
  updated_at: "",
  ...over,
});

const series = (over: Partial<SeriesRead> = {}): SeriesRead => ({
  id: "series-1",
  slug: "echo-valley",
  title: "Echo Valley",
  title_km: null,
  description: null,
  genres: ["Drama"],
  release_year: 2026,
  rating: null,
  monthly_price_usd: "4.99",
  poster_key: null,
  banner_key: null,
  trailer_url: null,
  is_published: true,
  is_short_movie: false,
  free_episode_count: 0,
  created_at: "",
  updated_at: "",
  ...over,
});

describe("movieToPoster", () => {
  it("shows a price tag and pay-marker href for a paid movie with no entitlement", () => {
    const poster = movieToPoster(paidMovie(), 0);
    expect(poster.entitlement).toEqual({ kind: "price", value: "$4.99" });
    expect(poster.watchHref).toContain("/pay/movie");
  });

  it("treats an active subscriber as owning every paid movie, not just purchased ones", () => {
    const poster = movieToPoster(paidMovie(), 0, undefined, false, true);
    expect(poster.entitlement).toEqual({ kind: "none" });
    expect(poster.watchHref).toBe("/watch?slug=the-last-drive");
  });

  it("still honors a direct purchase without a subscription", () => {
    const poster = movieToPoster(paidMovie(), 0, new Set(["movie-1"]), false, false);
    expect(poster.entitlement).toEqual({ kind: "none" });
    expect(poster.watchHref).toBe("/watch?slug=the-last-drive");
  });
});

describe("seriesToPoster", () => {
  const series = { id: "series-1", slug: "dragon-love-1999", title: "Dragon Love" } as SeriesRead;

  it("marks a series unlocked with a one-time purchase as owned and watchable", () => {
    const poster = seriesToPoster(series, 0, { owned: true });
    expect(poster.badge).toEqual({ kind: "owned", label: "OWNED" });
    expect(poster.watchLabel).toBe("Watch");
    expect(poster.watchHref).toBe("/watch/series/dragon-love-1999/1/1");
  });

  it("keeps the HD badge and 'View series' when not unlocked", () => {
    const poster = seriesToPoster(series, 0);
    expect(poster.badge).toEqual({ kind: "hd", label: "HD" });
    expect(poster.watchLabel).toBe("View series");
  });
});

describe("seriesToPoster", () => {
  it("uses free_episode_count for Watch now without prefetching seasons", () => {
    const poster = seriesToPoster(series({ free_episode_count: 2 }), 0);
    expect(poster.watchLabel).toBe("Watch now");
    expect(poster.watchHref).toBe("/watch/series/echo-valley/1/1");
  });

  it("keeps View series when there are no free episodes", () => {
    const poster = seriesToPoster(series({ free_episode_count: 0 }), 0);
    expect(poster.watchLabel).toBe("View series");
  });
});

describe("podcastToPoster", () => {
  const podcast = (over: Partial<ContentListItemRead> = {}): ContentListItemRead => ({
    id: "pod-1",
    type: "podcast",
    slug: "domnak-akum-ep65",
    title: "Domnak Akum EP65 — ភូមាហែកគុក",
    title_km: "ភូមាហែកគុក",
    description: null,
    genres: ["Horror"],
    poster_key: null,
    banner_key: null,
    price_usd: null,
    rating: null,
    runtime: "38m",
    release_year: 2026,
    is_free: false,
    updated_at: "",
    ...over,
  });

  it("splits Khmer headline and English episode eyebrow without duplication", () => {
    const poster = podcastToPoster(podcast(), 0, { isEntitled: false });
    expect(poster.titleKm).toBe("ភូមាហែកគុក");
    expect(poster.titleBelow).toBe("Domnak Akum EP65");
    expect(poster.metaText).toBe("38m · 2026");
    expect(poster.locked).toBe(true);
    expect(poster.watchHref).toBeUndefined();
    expect(poster.badge).toEqual({ kind: "none" });
  });

  it("marks free podcasts with FREE badge, unlocked, and linking to listen page", () => {
    const poster = podcastToPoster(podcast({ is_free: true, title: "ភូមាហែកគុក" }), 0, {
      isEntitled: false,
    });
    expect(poster.badge).toEqual({ kind: "free", label: "FREE" });
    expect(poster.locked).toBe(false);
    expect(poster.watchHref).toBe("/podcasts/domnak-akum-ep65");
    expect(poster.titleKm).toBeNull();
    expect(poster.titleBelow).toBe("ភូមាហែកគុក");
  });

  it("marks paid podcasts as unlocked, subscribed, and linking to listen page for entitled listeners", () => {
    const poster = podcastToPoster(podcast({ title_km: null, title: "Episode 1" }), 0, {
      isEntitled: true,
      subscribedLabel: "Subscribed",
    });
    expect(poster.locked).toBe(false);
    expect(poster.watchHref).toBe("/podcasts/domnak-akum-ep65");
    expect(poster.entitlement).toEqual({ kind: "subscribed", value: "Subscribed" });
    expect(poster.titleKm).toBeNull();
    expect(poster.titleBelow).toBe("Episode 1");
  });
});
