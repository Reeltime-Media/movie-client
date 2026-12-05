"use client";

import { Loader2, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/providers/LocaleProvider";
import { formatPodcastClock } from "@/lib/podcast-access";

const SKIP_SECONDS = 10;
const SPEEDS = [1, 1.25, 1.5, 2] as const;

function SkipButton({
  direction,
  onClick,
}: {
  direction: "back" | "forward";
  onClick: () => void;
}) {
  const Icon = direction === "back" ? RotateCcw : RotateCw;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${direction === "back" ? "Back" : "Forward"} ${SKIP_SECONDS} seconds`}
      className="relative grid h-11 w-11 cursor-pointer place-items-center rounded-full text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-brand"
    >
      <Icon size={30} strokeWidth={1.6} aria-hidden />
      <span
        aria-hidden
        className="absolute inset-0 grid place-items-center pt-0.5 text-[9px] font-extrabold tabular-nums"
      >
        {SKIP_SECONDS}
      </span>
    </button>
  );
}

/** Audio player controls for the dedicated episode listen page. */
export function PodcastAudioControls({
  url,
  headline,
  artwork,
  onError,
}: {
  url: string;
  headline: { eyebrow: string | null; title: string };
  artwork: string | null;
  onError: () => void;
}) {
  const { t } = useI18n();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) ? audio.duration : seconds;
    audio.currentTime = Math.min(Math.max(seconds, 0), max);
    setTime(audio.currentTime);
  }, []);

  const skip = useCallback(
    (delta: number) => {
      const audio = audioRef.current;
      if (audio) seekTo(audio.currentTime + delta);
    },
    [seekTo],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(() => undefined);
    else audio.pause();
  }, []);

  const cycleSpeed = useCallback(() => {
    setSpeedIndex((i) => {
      const next = (i + 1) % SPEEDS.length;
      if (audioRef.current) audioRef.current.playbackRate = SPEEDS[next];
      return next;
    });
  }, []);

  // Lock-screen / headset controls: episode name, cover, and transport keys.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({
      title: headline.title,
      artist: headline.eyebrow ?? "Reeltime",
      artwork: artwork ? [{ src: artwork, sizes: "800x1200" }] : [],
    });
    session.setActionHandler("play", () => audioRef.current?.play().catch(() => undefined));
    session.setActionHandler("pause", () => audioRef.current?.pause());
    session.setActionHandler("seekbackward", () => skip(-SKIP_SECONDS));
    session.setActionHandler("seekforward", () => skip(SKIP_SECONDS));
    session.setActionHandler("seekto", (d) => {
      if (typeof d.seekTime === "number") seekTo(d.seekTime);
    });
    return () => {
      session.metadata = null;
      for (const action of ["play", "pause", "seekbackward", "seekforward", "seekto"] as const) {
        session.setActionHandler(action, null);
      }
    };
  }, [headline.title, headline.eyebrow, artwork, skip, seekTo]);

  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="rounded-xl border border-border bg-surface-elevated p-4 sm:p-5">
      <audio
        ref={audioRef}
        src={url}
        autoPlay
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onPlaying={() => setBuffering(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onError={onError}
      />

      <div>
        <div className="group relative h-6">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border" aria-hidden />
          <div
            className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
            style={{ width: `${progress}%` }}
            aria-hidden
          />
          <div
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-text transition-transform group-hover:scale-110 group-focus-within:ring-2 group-focus-within:ring-brand"
            style={{ left: `${progress}%` }}
            aria-hidden
          />
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 0}
            step={1}
            value={Math.min(time, duration > 0 ? duration : 0)}
            disabled={duration <= 0}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Seek"
            aria-valuetext={`${formatPodcastClock(time)} of ${formatPodcastClock(duration)}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
        <div className="mt-0.5 flex justify-between text-[11px] font-medium tabular-nums text-text-muted">
          <span>{formatPodcastClock(time)}</span>
          <span>{formatPodcastClock(duration)}</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center">
        <button
          type="button"
          onClick={cycleSpeed}
          aria-label={`Playback speed ${SPEEDS[speedIndex]}x`}
          className="w-14 cursor-pointer justify-self-start rounded-md border border-border px-2 py-1 text-[12px] font-bold tabular-nums text-text-muted transition-colors hover:border-border-hover hover:text-text"
        >
          {SPEEDS[speedIndex]}×
        </button>
        <div className="flex items-center gap-2 sm:gap-3">
          <SkipButton direction="back" onClick={() => skip(-SKIP_SECONDS)} />
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? t("podcastPause") : t("podcastPlay")}
            className="grid h-14 w-14 cursor-pointer place-items-center rounded-full bg-text text-bg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {buffering && !playing ? (
              <Loader2 size={22} className="animate-spin" aria-hidden />
            ) : playing ? (
              <Pause size={22} fill="currentColor" aria-hidden />
            ) : (
              <Play size={22} fill="currentColor" className="translate-x-px" aria-hidden />
            )}
          </button>
          <SkipButton direction="forward" onClick={() => skip(SKIP_SECONDS)} />
        </div>
        <span aria-hidden />
      </div>
    </div>
  );
}
