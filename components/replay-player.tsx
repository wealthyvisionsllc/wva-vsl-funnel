"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { CTA, currentIdentity, identifyContact, track } from "./tracking";

type Milestone = "started" | "25" | "50" | "75" | "offer-reached" | "completed" | "cta";

function remember(milestone: string) {
  try {
    const stored = new Set(JSON.parse(localStorage.getItem("wva:replay") || "[]") as string[]);
    stored.add(milestone);
    localStorage.setItem("wva:replay", JSON.stringify([...stored]));
  } catch {
    /* Storage is optional. */
  }
}

function send(milestone: Milestone, watchSeconds = 0) {
  const identity = currentIdentity();
  if (!identity?.email) return;
  void fetch("/api/events/replay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: identity.email, milestone, watchSeconds }),
  }).catch(() => {});
}

export function ReplayPlayer({
  src,
  offerAt,
  sessionDate,
}: {
  src: string;
  offerAt: number;
  sessionDate: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const reported = useRef(new Set<string>());
  const [started, setStarted] = useState(false);
  const [offer, setOffer] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get("t");
    const email = params.get("e");
    async function identify() {
      if (token) {
        const response = await fetch("/api/replay/identify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const body = (await response.json()) as { email?: string };
        if (body.email) identifyContact(body.email);
      } else if (email?.includes("@")) {
        identifyContact(email);
      }
      if (token || email) {
        params.delete("t");
        params.delete("e");
        const next = `${location.pathname}${params.toString() ? `?${params}` : ""}${location.hash}`;
        history.replaceState(null, "", next);
      }
    }
    void identify();
  }, []);

  function mark(milestone: Milestone, watchSeconds = 0) {
    if (reported.current.has(milestone)) return;
    reported.current.add(milestone);
    remember(milestone);
    track(milestone === "cta" ? "cta_click" : "replay_progress", {
      milestone,
      session_date: sessionDate,
    });
    send(milestone, watchSeconds);
  }

  function progress(currentTime: number, duration: number) {
    if (!started) return;
    const percent = duration > 0 ? (currentTime / duration) * 100 : 0;
    for (const point of [25, 50, 75] as const) {
      if (percent >= point) mark(String(point) as Milestone, currentTime);
    }
    if (offerAt > 0 && currentTime >= offerAt) {
      mark("offer-reached", currentTime);
      setOffer(true);
    }
    if (percent >= 99 || (duration > 0 && currentTime >= duration - 0.25)) mark("completed", currentTime);
  }

  const applyHref = "/apply?utm_source=replay&utm_medium=web&utm_campaign=weekly-replay";

  return (
    <div className="replay-stage">
      <div className="player">
        {!started ? (
          <button
            type="button"
            className="poster"
            onClick={() => {
              setStarted(true);
              mark("started");
              queueMicrotask(() => video.current?.play().catch(() => {}));
            }}
            aria-label="Play the latest weekly live trading session"
          >
            <span className="play">
              <Play strokeWidth={1.5} fill="currentColor" />
            </span>
            <span className="film-label">Watch the latest session</span>
          </button>
        ) : (
          <video
            ref={video}
            controls
            autoPlay
            playsInline
            src={src}
            aria-label="Latest weekly live trading session with Abel Melendez"
            onPlay={() => mark("started")}
            onTimeUpdate={(event) => progress(event.currentTarget.currentTime, event.currentTarget.duration)}
            onEnded={() => {
              mark("completed");
              if (offerAt > 0) {
                mark("offer-reached");
                setOffer(true);
              }
            }}
          />
        )}
      </div>
      {offer && (
        <div className="replay-offer">
          <CTA source="replay-offer" href={applyHref}>
            Apply for Mentorship
          </CTA>
        </div>
      )}
      <p className="replay-secondary">
        <Link
          href={applyHref}
          onClick={() => {
            track("cta_click", { source: "replay-secondary" });
            send("cta");
          }}
        >
          Apply for Mentorship
        </Link>
      </p>
    </div>
  );
}
