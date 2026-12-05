"use client";

import { AlertCircle, ArrowLeft, Clock, Loader2, Lock, LogIn, Mic, Star } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PosterCard } from "@/components/catalog/PosterCard";
import { PageShell } from "@/components/layout/PageShell";
import { PodcastAccessModal } from "@/components/podcast/PodcastAccessModal";
import { PodcastAudioControls } from "@/components/podcast/PodcastAudioControls";
import { useI18n } from "@/components/providers/LocaleProvider";
import { CdnImage } from "@/components/ui/CdnImage";
import { useAuth } from "@/hooks/auth/use-auth";
import { useUser } from "@/hooks/auth/use-user";
import { posterThumbUrl, posterUrl } from "@/lib/api/core";
import { podcastToPoster } from "@/lib/api/mappers";
import { authorizePodcastAudio } from "@/lib/api/podcasts";
import { hasActiveSubscription, listMySubscriptions } from "@/lib/api/subscriptions";
import type { ContentListItemRead } from "@/lib/api/types";
import { isAdminUser } from "@/lib/auth/is-admin";
import { loginPathWithNext } from "@/lib/auth-redirect";
import { swallow } from "@/lib/log";
import {
  podcastHeadline,
  podcastListenHref,
  podcastLockReason,
  type PodcastLockReason,
} from "@/lib/podcast-access";

const MORE_LIMIT = 10;

type AudioState =
  | { status: "authorizing" }
  | { status: "playing"; url: string }
  | { status: "locked"; reason: PodcastLockReason }
  | { status: "not-ready" }
  | { status: "error"; message: string };

export function PodcastListenView({
  podcast,
  moreEpisodes,
}: {
  podcast: ContentListItemRead | null;
  moreEpisodes: ContentListItemRead[];
}) {
  const { t } = useI18n();
  const { loggedIn } = useAuth();
  const { user } = useUser();
  const isAdmin = isAdminUser(user);
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [audioState, setAudioState] = useState<AudioState>({ status: "authorizing" });
  const [retryKey, setRetryKey] = useState(0);
  const [dismissedAccessPopup, setDismissedAccessPopup] = useState(false);
  const [moreLockedPodcast, setMoreLockedPodcast] = useState<{
    podcast: ContentListItemRead;
    reason: PodcastLockReason;
  } | null>(null);
  const hasSubscription = loggedIn && subscriptionActive;

  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    listMySubscriptions()
      .catch(swallow("podcast-listen: load subscriptions", []))
      .then((subs) => {
        if (!cancelled) setSubscriptionActive(hasActiveSubscription(subs));
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  useEffect(() => {
    if (!podcast) return;
    let cancelled = false;

    authorizePodcastAudio(podcast.id)
      .then((url) => {
        if (cancelled) return;
        setAudioState({ status: "playing", url });
        setDismissedAccessPopup(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const statusCode =
          err && typeof err === "object" && "status" in err
            ? Number((err as { status: unknown }).status)
            : 0;
        if (statusCode === 403) {
          setAudioState({ status: "locked", reason: loggedIn ? "subscribe" : "signin" });
          setDismissedAccessPopup(false);
        } else if (statusCode === 409) {
          setAudioState({ status: "not-ready" });
        } else {
          setAudioState({
            status: "error",
            message: err instanceof Error ? err.message : t("podcastErrorDesc"),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [podcast, loggedIn, retryKey, t]);

  const retryPlayback = useCallback(() => {
    setAudioState({ status: "authorizing" });
    setRetryKey((k) => k + 1);
  }, []);

  const isEntitled = useCallback(
    (item: ContentListItemRead) =>
      podcastLockReason({ isFree: item.is_free, loggedIn, hasSubscription, isAdmin }) === null,
    [loggedIn, hasSubscription, isAdmin],
  );

  const related = useMemo(() => moreEpisodes.slice(0, MORE_LIMIT), [moreEpisodes]);

  if (!podcast) {
    return (
      <PageShell fullWidth>
        <div className="flex h-64 flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-[15px] font-semibold text-text">{t("podcastNotFoundTitle")}</p>
          <p className="max-w-sm text-[13px] text-text-muted">{t("podcastNotFoundDesc")}</p>
          <Link href="/podcasts" className="text-[13px] font-semibold text-brand hover:underline">
            {t("podcastBackToAll")}
          </Link>
        </div>
      </PageShell>
    );
  }

  const headline = podcastHeadline(podcast);
  const cover = posterThumbUrl(podcast.poster_key, 400, podcast.updated_at);
  const artwork = posterUrl(podcast.poster_key, podcast.updated_at) ?? null;

  return (
    <PageShell fullWidth>
      {/* Top Player Section */}
      <section className="relative overflow-hidden border-b border-border bg-surface py-6 sm:py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 md:px-8">
          <Link
            href="/podcasts"
            className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-text-muted transition-colors hover:text-text"
          >
            <ArrowLeft size={15} aria-hidden />
            {t("podcastBackToAll")}
          </Link>

          <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
            {/* Cover */}
            <div
              className="relative aspect-[2/3] w-36 shrink-0 overflow-hidden rounded-md border border-border bg-surface-elevated sm:w-44 md:w-48"
              style={{ viewTransitionName: `poster-${podcast.id}` }}
            >
              {cover ? (
                <CdnImage
                  src={cover}
                  alt={headline.title}
                  fill
                  sizes="(min-width: 768px) 192px, 176px"
                  className="object-cover"
                  loading="eager"
                  fetchPriority="high"
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-text-muted" aria-hidden>
                  <Mic size={36} />
                </div>
              )}
              {podcast.is_free ? (
                <span className="absolute left-2 top-2 rounded-sm bg-success px-1.5 py-0.5 text-[9px] font-bold tracking-[0.08em] text-white">
                  FREE
                </span>
              ) : null}
            </div>

            {/* Title + Player */}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand">
                {t("podcastBadge")}
              </p>
              <h1 className="mt-1 text-balance text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-text md:text-[30px]">
                {headline.title}
              </h1>
              {headline.eyebrow ? (
                <p className="mt-1 text-[14px] font-medium text-text-muted">{headline.eyebrow}</p>
              ) : null}

              {(podcast.rating || podcast.release_year || podcast.runtime) ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
                  {podcast.rating ? (
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Star size={13} className="fill-warning text-warning shrink-0" aria-hidden />
                      {podcast.rating}
                    </span>
                  ) : null}
                  {podcast.rating && (podcast.release_year || podcast.runtime) ? (
                    <span className="text-border-hover" aria-hidden>·</span>
                  ) : null}
                  {podcast.release_year ? <span>{podcast.release_year}</span> : null}
                  {podcast.release_year && podcast.runtime ? (
                    <span className="text-border-hover" aria-hidden>·</span>
                  ) : null}
                  {podcast.runtime ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} aria-hidden />
                      {podcast.runtime}
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-5 max-w-xl">
                {audioState.status === "authorizing" ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-elevated px-5 py-6 text-[13px] font-medium text-text-muted">
                    <Loader2 size={18} className="animate-spin" aria-hidden />
                    {t("podcastConnecting")}
                  </div>
                ) : audioState.status === "playing" ? (
                  <PodcastAudioControls
                    key={audioState.url}
                    url={audioState.url}
                    headline={headline}
                    artwork={artwork}
                    onError={() =>
                      setAudioState({ status: "error", message: t("podcastErrorDesc") })
                    }
                  />
                ) : audioState.status === "locked" ? (
                  <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface-elevated p-5">
                    <div className="flex items-center gap-2 text-text">
                      {audioState.reason === "signin" ? (
                        <LogIn size={18} className="text-brand" aria-hidden />
                      ) : (
                        <Lock size={18} className="text-brand" aria-hidden />
                      )}
                      <p className="text-[15px] font-bold">
                        {audioState.reason === "signin"
                          ? t("podcastSignInTitle")
                          : t("podcastSubscribeTitle")}
                      </p>
                    </div>
                    <p className="text-[13px] leading-relaxed text-text-muted">
                      {audioState.reason === "signin"
                        ? t("podcastSignInDesc")
                        : t("podcastSubscribeDesc")}
                    </p>
                    <Link
                      href={
                        audioState.reason === "signin"
                          ? loginPathWithNext(podcastListenHref(podcast.slug))
                          : "/pricing"
                      }
                      className="inline-flex items-center justify-center rounded-md bg-brand px-5 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-brand-hover"
                    >
                      {audioState.reason === "signin"
                        ? t("podcastSignInCta")
                        : t("podcastSubscribeCta")}
                    </Link>
                  </div>
                ) : audioState.status === "not-ready" ? (
                  <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-elevated p-5">
                    <Mic size={20} className="shrink-0 text-text-muted" aria-hidden />
                    <div>
                      <p className="text-[14px] font-bold text-text">{t("podcastNotReadyTitle")}</p>
                      <p className="mt-0.5 text-[12px] text-text-muted">{t("podcastNotReadyDesc")}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface-elevated p-5">
                    <div className="flex items-center gap-2 text-danger">
                      <AlertCircle size={18} aria-hidden />
                      <p className="text-[14px] font-bold text-text">{t("podcastErrorTitle")}</p>
                    </div>
                    <p className="text-[12px] text-text-muted">{audioState.message}</p>
                    <button
                      type="button"
                      onClick={retryPlayback}
                      className="cursor-pointer rounded-md border border-border bg-surface px-4 py-2 text-[13px] font-bold text-text transition-colors hover:border-border-hover"
                    >
                      {t("podcastRetry")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* More episodes */}
      {related.length > 0 ? (
        <section className="py-8 pb-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 md:px-8">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-5 w-1.5 rounded-full bg-brand" aria-hidden />
                <h2 className="text-[17px] font-bold tracking-[-0.01em] text-text">
                  {t("podcastMoreEpisodes")}
                </h2>
              </div>
              <Link
                href="/podcasts"
                className="text-[12px] font-semibold text-text-muted transition-colors hover:text-text"
              >
                {t("sectionSeeAll")}
              </Link>
            </div>

            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {related.map((item, i) => {
                const entitled = isEntitled(item);
                return (
                  <li key={item.id}>
                    <PosterCard
                      {...podcastToPoster(item, i, {
                        isEntitled: entitled,
                        subscribedLabel: t("tvSubscribed"),
                      })}
                      onSelect={
                        entitled
                          ? undefined
                          : () =>
                              setMoreLockedPodcast({
                                podcast: item,
                                reason: loggedIn ? "subscribe" : "signin",
                              })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {/* No-access pop-up if opened directly without access */}
      {audioState.status === "locked" && !dismissedAccessPopup && !moreLockedPodcast ? (
        <PodcastAccessModal
          podcast={podcast}
          reason={audioState.reason}
          onClose={() => setDismissedAccessPopup(true)}
        />
      ) : null}

      {/* No-access pop-up when clicking a locked episode in More episodes */}
      {moreLockedPodcast ? (
        <PodcastAccessModal
          podcast={moreLockedPodcast.podcast}
          reason={moreLockedPodcast.reason}
          onClose={() => setMoreLockedPodcast(null)}
        />
      ) : null}
    </PageShell>
  );
}
