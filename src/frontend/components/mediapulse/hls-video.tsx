"use client";

import { useEffect, useRef } from "react";
import Hls from "hls.js";

import { cn } from "@/lib/utils";

/** Native + HLS (.m3u8 Steam Store Trailer) HTML5 Video Player using built-in browser controls */
export function HlsVideo({
  src,
  poster,
  autoPlay = true,
  muted = false,
  loop = false,
  className,
}: {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    const isHls = src.includes(".m3u8");
    let hls: Hls | null = null;

    if (isHls && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        startLevel: -1,
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay) {
          video.muted = muted;
          video.play().catch(() => {
            video.muted = true;
            video.play().catch(() => {});
          });
        }
      });
    } else {
      video.src = src;
      if (autoPlay) {
        video.muted = muted;
        video.play().catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [src, autoPlay, muted]);

  return (
    <video
      ref={videoRef}
      poster={poster || undefined}
      controls
      autoPlay={autoPlay}
      muted={muted}
      playsInline
      loop={loop}
      className={cn("h-full w-full bg-[#121212] object-contain", className)}
    />
  );
}
