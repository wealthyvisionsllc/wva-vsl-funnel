"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { funnel } from "@/lib/site";
import { attributed, campaign, currentIdentity, track } from "./tracking";

declare global {
  interface Window {
    Calendly?: {
      initInlineWidget: (opts: { url: string; parentElement: HTMLElement; resize: boolean }) => void;
    };
  }
}

export function Calendar() {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const el = root.current;
    if (!el || !ready || !window.Calendly) return;
    const url = new URL(attributed(funnel.calendar));
    url.searchParams.set("hide_event_type_details", "1");
    url.searchParams.set("primary_color", "00794e");
    const identity = currentIdentity();
    if (identity?.email) url.searchParams.set("email", identity.email);
    for (const [key, value] of Object.entries(campaign())) url.searchParams.set(key, value);
    window.Calendly.initInlineWidget({ url: url.href, parentElement: el, resize: true });
    const iframe = el.querySelector("iframe");
    if (iframe) iframe.title = "Schedule a free WVA strategy call";
    let confirmed = false;
    function receive(event: MessageEvent) {
      if (
        confirmed ||
        event.origin !== "https://calendly.com" ||
        !event.source ||
        event.source !== el?.querySelector("iframe")?.contentWindow ||
        event.data?.event !== "calendly.event_scheduled"
      )
        return;
      confirmed = true;
      track("appointment_confirmed");
      router.replace(attributed(funnel.thanks));
    }
    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      el.replaceChildren();
    };
  }, [ready, router]);

  if (!/^https:\/\/calendly\.com\/[^/?#]+\/[^/?#]+/.test(funnel.calendar)) {
    return (
      <div className="panel follow">
        <CalendarDays size={32} />
        <h2>Scheduling is not available yet.</h2>
        <p>
          No call has been booked. Please check back or{" "}
          <a href={funnel.community}>visit the free WVA community</a>.
        </p>
      </div>
    );
  }
  return (
    <>
      <Script
        src="https://assets.calendly.com/assets/external/widget.js"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      {failed ? (
        <p role="alert" className="mt-8">
          The calendar couldn’t load.
        </p>
      ) : (
        <div className="calendar" ref={root}>
          {!ready && <p role="status">Loading Calendly…</p>}
        </div>
      )}
      <a
        className="cal-link"
        href={funnel.calendar}
        onClick={(e) => {
          const url = new URL(attributed(funnel.calendar));
          const identity = currentIdentity();
          if (identity?.email) url.searchParams.set("email", identity.email);
          e.currentTarget.href = url.href;
        }}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open Calendly in a new tab
      </a>
    </>
  );
}
