import type { Metadata } from "next";

const DEFAULT_SITE_URL = "https://www.reeltime.fun";

export const SITE_NAME = "Reeltime Media";
export const SITE_DESCRIPTION =
  "Cambodia-focused streaming — movies, series, short films, horror podcasts, and live TV.";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function formatMediaTitle(title: string, titleKm?: string | null): string {
  const km = titleKm?.replace(/\u200b/g, "").trim();
  const en = title.trim();
  if (km && en && km !== en) return `${km} · ${en}`;
  return km || en || SITE_NAME;
}

export function buildMediaMetadata({
  title,
  description,
  imageUrl,
  canonicalPath,
  type = "video.other",
}: {
  title: string;
  description?: string | null;
  imageUrl?: string;
  canonicalPath?: string;
  type?: "website" | "video.movie" | "video.tv_show" | "video.other";
}): Metadata {
  const cleanDesc = description?.trim() || SITE_DESCRIPTION;
  const images = imageUrl ? [{ url: imageUrl, alt: title }] : undefined;

  return {
    title,
    description: cleanDesc,
    alternates: canonicalPath ? { canonical: canonicalPath } : undefined,
    openGraph: {
      title,
      description: cleanDesc,
      siteName: SITE_NAME,
      type,
      url: canonicalPath,
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description: cleanDesc,
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}
