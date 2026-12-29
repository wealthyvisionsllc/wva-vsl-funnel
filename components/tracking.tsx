"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { funnel } from "@/lib/site";

const marketingEnabled = !!(funnel.analytics || funnel.pixel || funnel.acTracking);
const campaignKey = "wva:campaign";
const firstTouchKey = "wva:first-touch";
const landingKey = "wva:landing";
const consentKey = "wva:analytics";
const identityKey = "wva_contact";
let current: Record<string, string> = {};
let running = false;
let lastPage = "";
let acReady = false;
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
    vgo?: (...args: unknown[]) => void;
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
    if (!localStorage.getItem(firstTouchKey) && Object.keys(current).length)
      localStorage.setItem(firstTouchKey, JSON.stringify(current));
    if (!localStorage.getItem(landingKey))
      localStorage.setItem(
        landingKey,
        JSON.stringify({
          landingPage: location.pathname + location.search,
          referrer: document.referrer.slice(0, 300),
          funnel: new URLSearchParams(location.search).get("funnel") === "webinar" ? "webinar" : "vsl",
        }),
      );
  } catch {
    /* Storage is optional. */
  }
  return current;
}

export function attribution() {
  const last = campaign();
  let first = last;
  let landing = { landingPage: "", referrer: "", funnel: "vsl" as "vsl" | "webinar" };
  try {
    first = JSON.parse(localStorage.getItem(firstTouchKey) || "null") || last;
    landing = { ...landing, ...JSON.parse(localStorage.getItem(landingKey) || "{}") };
  } catch {
    /* Storage is optional. */
  }
  return { first, last, ...landing };
}

export function identifyContact(email: string, firstName = "") {
  const value = encodeURIComponent(JSON.stringify({ email: email.trim().toLowerCase(), firstName }));
  document.cookie = `${identityKey}=${value}; Path=/; Max-Age=${60 * 60 * 24 * 90}; SameSite=Lax`;
  try {
    localStorage.setItem(identityKey, value);
  } catch {}
  identifyAc(email);
  void attachStoredMilestones(email);
}

export function currentIdentity() {
  const params = new URLSearchParams(location.search);
  const queryEmail = params.get("email");
  if (queryEmail && queryEmail.includes("@")) {
    identifyContact(queryEmail);
    params.delete("email");
    params.delete("contact");
    const next = `${location.pathname}${params.toString() ? `?${params}` : ""}${location.hash}`;
    history.replaceState(null, "", next);
    return { email: queryEmail.trim().toLowerCase() };
  }
  const cookie = document.cookie.split("; ").find((row) => row.startsWith(`${identityKey}=`));
  const raw = cookie?.slice(identityKey.length + 1) || localStorage.getItem(identityKey) || "";
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as { email?: string };
    return parsed.email ? { email: parsed.email } : null;
  } catch {
    return null;
  }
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

function identifyAc(email: string) {
  if (!acReady || !email) return;
  window.vgo?.("setEmail", email);
  window.vgo?.("process");
}

function enableAc() {
  if (!funnel.acTracking || acReady) return;
  const w = window as Window & { visitorGlobalObjectAlias?: string; vgo?: (...args: unknown[]) => void };
  w.visitorGlobalObjectAlias = "vgo";
  w.vgo =
    w.vgo ||
    function (...args: unknown[]) {
      ((w.vgo as unknown as { q?: unknown[] }).q ||= []).push(args);
    };
  load("https://diffuser-cdn.app-us1.com/diffuser/diffuser.js");
  w.vgo("setAccount", funnel.acTracking);
  w.vgo("setTrackByDefault", true);
  const identity = currentIdentity();
  if (identity?.email) w.vgo("setEmail", identity.email);
  w.vgo("process");
  acReady = true;
}

async function attachStoredMilestones(email: string) {
  try {
    const stored = JSON.parse(localStorage.getItem("wva:vsl") || "[]") as string[];
    if (!stored.length) return;
    await fetch("/api/events/vsl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, milestones: stored }),
    });
  } catch {
    /* Tracking must never block the page. */
  }
}

function enable() {
  if (running) return;
  running = true;
  enableAc();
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
  replay_progress: "Replay_Progress",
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
    const identity = currentIdentity();
    if (identity?.email && path === "/") {
      void fetch("/api/events/vsl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identity.email, milestones: ["visited"] }),
      }).catch(() => {});
    }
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
