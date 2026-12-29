"use client";

import Link from "next/link";
import { useEffect } from "react";
import { currentIdentity, identifyContact, track } from "./tracking";

const applyHref = "/apply?utm_source=replay&utm_medium=web&utm_campaign=weekly-replay";

function send(event: "link-clicked" | "cta") {
  const identity = currentIdentity();
  if (!identity?.email) return;
  void fetch("/api/events/replay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: identity.email, event }),
  }).catch(() => {});
}

export function ReplayActions({ shareUrl, passcode }: { shareUrl: string; passcode: string }) {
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

  return (
    <div className="replay-stage">
      <p>
        <a
          className="cta"
          href={shareUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            track("replay_progress", { milestone: "link-clicked" });
            send("link-clicked");
          }}
        >
          Watch the replay
        </a>
      </p>
      {passcode ? <p className="replay-passcode">Passcode: {passcode}</p> : null}
      <p className="replay-offer">
        <Link
          className="cta"
          href={applyHref}
          onClick={() => {
            track("cta_click", { source: "replay" });
            send("cta");
          }}
        >
          Apply for Mentorship
        </Link>
      </p>
    </div>
  );
}
