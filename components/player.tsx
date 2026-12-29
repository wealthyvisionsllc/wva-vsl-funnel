"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Play, AudioLines } from "lucide-react";
import { funnel, media } from "@/lib/site";
import { track, currentIdentity } from "./tracking";
import { Mark } from "./brand";

function embedUrl(source: string) {
  if (!source.startsWith("https://")) return "";
  const url = new URL(source);
  const id = url.pathname.split("/").filter(Boolean).pop();
  if (["www.youtube.com", "youtube.com", "youtu.be", "www.youtube-nocookie.com"].includes(url.hostname)) {
    const origin = typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : "";
    return `https://www.youtube-nocookie.com/embed/${url.searchParams.get("v") || id}?autoplay=1&playsinline=1&enablejsapi=1&rel=0${origin}`;
  }
  if (["vimeo.com", "player.vimeo.com"].includes(url.hostname)) {
    return `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`;
  }
  return "";
}

function remember(milestone: string) {
  try {
    const stored = new Set(JSON.parse(localStorage.getItem("wva:vsl") || "[]") as string[]);
    stored.add(milestone);
    localStorage.setItem("wva:vsl", JSON.stringify([...stored]));
    return [...stored];
  } catch {
    return [milestone];
  }
}

function sendMilestones(milestones: string[], percent?: number) {
  const identity = currentIdentity();
  if (!identity?.email) return;
  void fetch("/api/events/vsl", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: identity.email, milestones, percent }),
  }).catch(() => {});
}

export function Player({ source = media.vsl, personal = false }: { source?: string; personal?: boolean }) {
  const [active, setActive] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const reported = useRef(new Set<number>());
  const started = useRef(false);
  const embed = embedUrl(source);

  function mark(milestone: string, percent?: number) {
    if (personal) return;
    remember(milestone);
    sendMilestones([milestone], percent);
  }
  function startedWatching() {
    if (personal || started.current) return;
    started.current = true;
    mark("started");
  }
  function progress(percent: number, currentTime = 0) {
    if (personal || !Number.isFinite(percent)) return;
    startedWatching();
    for (const milestone of [25, 50, 75, 100]) {
      if (percent >= milestone && !reported.current.has(milestone)) {
        reported.current.add(milestone);
        track("vsl_progress", { percent: milestone });
        if (milestone < 100) mark(String(milestone), percent);
        else mark("completed", 100);
      }
    }
    if (funnel.vslOfferAt && currentTime >= funnel.vslOfferAt && !reported.current.has(-1)) {
      reported.current.add(-1);
      mark("offer-reached", percent);
    }
  }
  useEffect(() => {
    if (!active || !embed || personal) return;
    const origin = new URL(embed).origin;
    const player = frame.current;
    const post = (message: object) => player?.contentWindow?.postMessage(JSON.stringify(message), origin);
    function connect() {
      if (origin.includes("vimeo")) {
        for (const value of ["play", "timeupdate", "ended"]) post({ method: "addEventListener", value });
      } else {
        post({ event: "listening", id: "wva" });
        post({ event: "command", func: "addEventListener", args: ["onStateChange"] });
      }
    }
    function receive(e: MessageEvent) {
      if (e.origin !== origin || e.source !== player?.contentWindow) return;
      let data = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (data?.event === "play" || (data?.event === "onStateChange" && data.info === 1)) startedWatching();
      if (data?.event === "timeupdate") progress(data.data.percent * 100, data.data.seconds || 0);
      if (data?.event === "infoDelivery" && data.info?.duration)
        progress((data.info.currentTime / data.info.duration) * 100, data.info.currentTime || 0);
      if (data?.event === "ended" || (data?.event === "onStateChange" && data.info === 0)) progress(100);
    }
    window.addEventListener("message", receive);
    player?.addEventListener("load", connect);
    connect();
    return () => {
      window.removeEventListener("message", receive);
      player?.removeEventListener("load", connect);
    };
  }, [active, embed, personal]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = personal ? "A message from Abel" : "Watch the presentation";
  return (
    <div className="player">
      {!active ? (
        <button
          type="button"
          className="poster"
          onClick={() => setActive(true)}
          aria-label={`Play video: ${label}`}
        >
          <Image src={media.poster} alt="" fill unoptimized priority={!personal} className="object-cover" />
          <Mark />
          <span className="play">
            <Play strokeWidth={1.5} fill="currentColor" />
          </span>
          <span className="film-label">
            <AudioLines size={18} />
            {label}
          </span>
          {!personal && media.duration && <span className="duration">{media.duration}</span>}
        </button>
      ) : embed ? (
        <iframe
          ref={frame}
          src={embed}
          title={label}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <video
          controls
          autoPlay
          playsInline
          src={source}
          aria-label={label}
          onPlay={() => startedWatching()}
          onTimeUpdate={(e) =>
            progress((e.currentTarget.currentTime / e.currentTarget.duration) * 100, e.currentTarget.currentTime)
          }
          onEnded={() => progress(100)}
        >
          {!personal && media.captions && (
            <track kind="captions" label="English" srcLang="en" src={media.captions} default />
          )}
        </video>
      )}
    </div>
  );
}
