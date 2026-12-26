"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { funnel } from "@/lib/site";

const marketingEnabled = !!(funnel.analytics || funnel.pixel);
const campaignKey = "wva:campaign";
const consentKey = "wva:analytics";
let current: Record<string, string> = {};
let running = false;
let lastPage = "";
type Pixel = ((...args: unknown[]) => void) & {
  callMethod?: Pixel;
  queue: unknown[][];
  version: string;
  loaded: boolean;
};
declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: Pixel;
  }
}

export function campaign() {
  const pairs = [...new URLSearchParams(location.search)]
    .filter(([k]) => /^utm_(source|medium|campaign|term|content|id)$/.test(k))
    .map(([k, v]) => [k, v.slice(0, 150)]);
  if (pairs.length) current = Object.fromEntries(pairs);
  try {
    if (pairs.length) sessionStorage.setItem(campaignKey, JSON.stringify(current));
    else current = JSON.parse(sessionStorage.getItem(campaignKey) || "{}");
  } catch {
    /* Storage is optional. */
  }
  return current;
}

export function attributed(path: string) {
  const url = new URL(path, location.origin);
  for (const [key, value] of Object.entries(campaign())) url.searchParams.set(key, value);
  return url.href;
}

function load(src: string) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  document.head.appendChild(script);
}

function ga(...args: unknown[]) {
  if (!funnel.analytics || !args.length) return;
  // eslint-disable-next-line prefer-rest-params -- gtag processes Arguments objects, not arrays.
  (window.dataLayer ??= []).push(arguments);
}

function enable() {
  if (running) return;
  running = true;
  if (funnel.analytics) {
    ga("js", new Date());
    ga("config", funnel.analytics, { send_page_view: false });
    load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(funnel.analytics)}`);
  }
  if (funnel.pixel) {
    const pixel = Object.assign(
      (...args: unknown[]) => {
        if (pixel.callMethod) pixel.callMethod(...args);
        else pixel.queue.push(args);
      },
      { queue: [] as unknown[][], version: "2.0", loaded: true },
    ) as Pixel;
    window.fbq = pixel;
    pixel("init", funnel.pixel);
    load("https://connect.facebook.net/en_US/fbevents.js");
  }
}

const events = {
  page_view: "PageView",
  cta_click: "CTA_Click",
  vsl_progress: "VSL_Progress",
  application_start: "Application_Start",
  application_submit: "Lead",
  appointment_confirmed: "Schedule",
};
export function track(name: keyof typeof events, details: Record<string, string | number> = {}) {
  if (!running) return;
  ga("event", name, details);
  const standard = ["page_view", "application_submit", "appointment_confirmed"].includes(name);
  window.fbq?.(standard ? "track" : "trackCustom", events[name], details);
}

export function Tracking() {
  const path = usePathname();
  const [consent, setConsent] = useState("loading");
  useEffect(() => {
    campaign();
    if (!marketingEnabled) return;
    let choice = "";
    try {
      choice = localStorage.getItem(consentKey) || "";
    } catch {}
    if (consent === "loading") {
      queueMicrotask(() => setConsent(choice));
    } else if (consent === "yes" && path !== lastPage) {
      enable();
      lastPage = path;
      track("page_view", { page_path: path, page_location: location.href });
    }
  }, [path, consent]);
  function choose(value: string) {
    try {
      localStorage.setItem(consentKey, value);
    } catch {}
    setConsent(value);
    if (value === "no" && running) location.reload();
  }
  if (!marketingEnabled || consent === "loading") return null;
  if (consent)
    return (
      <button className="preferences" onClick={() => setConsent("")}>
        Cookie preferences
      </button>
    );
  return (
    <aside className="cookie" aria-label="Cookie choices">
      <p>
        Allow analytics and advertising cookies to measure visits and applications?{" "}
        <Link href="/privacy">Privacy policy</Link>
      </p>
      <button onClick={() => choose("no")}>Decline</button>
      <button onClick={() => choose("yes")}>Allow</button>
    </aside>
  );
}

export function CTA({
  source,
  children = funnel.cta,
  compact = false,
  href = funnel.apply,
}: {
  source: string;
  children?: React.ReactNode;
  compact?: boolean;
  href?: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={compact ? "cta compact" : "cta"}
      onClick={(event) => {
        track("cta_click", { source });
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && href.startsWith("/")) {
          event.preventDefault();
          router.push(attributed(href));
        }
      }}
    >
      {children}
      {compact ? <ArrowUpRight size={17} /> : <ArrowRight size={21} />}
    </Link>
  );
}
