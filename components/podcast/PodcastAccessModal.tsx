"use client";

import { Lock, LogIn, Mic, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { useI18n } from "@/components/providers/LocaleProvider";
import { CdnImage } from "@/components/ui/CdnImage";
import { posterThumbUrl } from "@/lib/api/core";
import type { ContentListItemRead } from "@/lib/api/types";
import { loginPathWithNext } from "@/lib/auth-redirect";
import { podcastHeadline, podcastListenHref, type PodcastLockReason } from "@/lib/podcast-access";

function isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Modal pop-up shown ONLY when a viewer does not have access to a podcast
 * episode (either needs to sign in or subscribe to a plan).
 */
export function PodcastAccessModal({
  podcast,
  reason,
  onClose,
}: {
  podcast: ContentListItemRead;
  reason: PodcastLockReason;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const headline = podcastHeadline(podcast);
  const cover = posterThumbUrl(podcast.poster_key, 400, podcast.updated_at);
  const signin = reason === "signin";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    // Do not call dialog.close() in cleanup: in React StrictMode the cleanup
    // queues an async `close` event that fires right after remount and would
    // dismiss the dialog on open. Unmounting removes the <dialog> directly.
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutsideDialog(event, dialog);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutsideDialog(event, dialog)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      return () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={(e) => {
        if (!e.currentTarget.open) onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
      className="rt-podcast-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),26rem)] overflow-y-auto rounded-xl border border-border bg-surface p-0 text-text shadow-2xl"
    >
      <div className="relative p-5 sm:p-6">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-8 w-8 cursor-pointer place-items-center rounded-md text-text-muted transition-colors hover:bg-surface-elevated hover:text-text focus-visible:outline-2 focus-visible:outline-brand"
        >
          <X size={16} aria-hidden />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="relative aspect-[2/3] w-24 overflow-hidden rounded-[4px] bg-surface-elevated sm:w-28">
            {cover ? (
              <CdnImage src={cover} alt="" fill sizes="112px" className="object-cover" />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-text-muted" aria-hidden>
                <Mic size={24} />
              </div>
            )}
          </div>

          <p className="mt-4 text-balance text-[17px] font-bold leading-snug text-text">
            {headline.title}
          </p>
          {headline.eyebrow ? (
            <p className="mt-0.5 text-[12px] font-medium text-text-muted">{headline.eyebrow}</p>
          ) : null}
          {podcast.runtime ? (
            <p className="mt-1 text-[12px] text-text-disabled">{podcast.runtime}</p>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2.5 rounded-lg border border-border bg-surface-elevated px-4 py-5 text-center">
          <div className="text-text-muted">
            {signin ? <LogIn size={22} aria-hidden /> : <Lock size={22} aria-hidden />}
          </div>
          <h1 id={titleId} className="text-[15px] font-bold text-text">
            {signin ? t("podcastSignInTitle") : t("podcastSubscribeTitle")}
          </h1>
          <p className="max-w-xs text-[12px] leading-relaxed text-text-muted">
            {signin ? t("podcastSignInDesc") : t("podcastSubscribeDesc")}
          </p>
          <Link
            href={signin ? loginPathWithNext(podcastListenHref(podcast.slug)) : "/pricing"}
            className="mt-1 inline-flex items-center justify-center rounded-md bg-brand px-5 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-brand-hover"
          >
            {signin ? t("podcastSignInCta") : t("podcastSubscribeCta")}
          </Link>
        </div>
      </div>
    </dialog>
  );
}
