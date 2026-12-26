"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CircleCheck } from "lucide-react";
import { type Answers, background, contact, goals, questions, trading } from "@/lib/assessment";
import { funnel } from "@/lib/site";
import { attributed, campaign, track } from "./tracking";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
  }
}

const steps = [
  { title: "Your trading experience", schema: trading },
  { title: "Where are you getting stuck?", schema: background },
  { title: "Your next six months", schema: goals },
  { title: "How can we reach you?", schema: contact },
];

export default function ApplicationForm() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({ marketing: false, consent: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState("");
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const challenge = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const started = useRef(false);
  const router = useRouter();
  const last = step === steps.length - 1;

  useEffect(() => {
    if (!last || !ready || !challenge.current || !window.turnstile) return;
    const id = window.turnstile.render(challenge.current, {
      sitekey: funnel.turnstile,
      theme: "dark",
      size: "flexible",
      action: "apply",
      callback: (value: string) => {
        setToken(value);
        setError("");
      },
      "expired-callback": () => setToken(""),
      "error-callback": () => setError("The verification could not load. Please refresh to retry."),
    });
    widget.current = id;
    return () => {
      window.turnstile?.remove(id);
      widget.current = undefined;
    };
  }, [ready, last]);

  function change(key: keyof Answers, value: string | boolean) {
    if (!started.current) {
      track("application_start");
      started.current = true;
    }
    setAnswers((old) => ({
      ...old,
      [key]: value,
      ...(key === "market" ? { otherMarket: "" } : {}),
      ...(key === "coached" ? { coachingHistory: "" } : {}),
    }));
    setError("");
  }
  function go(next: number) {
    setStep(next);
    setError("");
    setToken("");
    requestAnimationFrame(() => title.current?.focus());
  }
  function select(key: keyof typeof questions, label: string) {
    return (
      <label>
        {label}
        <select
          name={key}
          required
          value={String(answers[key] || "")}
          onChange={(e) => change(key, e.target.value)}
        >
          <option value="" disabled>
            Select an option
          </option>
          {questions[key].map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  }
  function input(key: "email" | "phone" | "name" | "otherMarket", label: string, type = "text") {
    return (
      <label>
        {label}
        <input
          type={type}
          name={key}
          autoComplete={key === "phone" ? "tel" : key === "otherMarket" ? "off" : key}
          required
          maxLength={key === "email" ? 254 : key === "phone" ? 28 : 100}
          value={String(answers[key] || "")}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  function paragraph(key: "challenges" | "goals" | "coachingHistory", label: string, hint: string) {
    return (
      <label>
        {label}
        <textarea
          name={key}
          required
          minLength={key === "coachingHistory" ? 1 : 10}
          maxLength={key === "coachingHistory" ? 800 : 1200}
          placeholder={hint}
          value={String(answers[key] || "")}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const valid = steps[step].schema.safeParse(answers);
    if (!valid.success) {
      const issue = valid.error.issues[0];
      const field = event.currentTarget.elements.namedItem(String(issue.path[0]));
      if (field instanceof HTMLElement) field.focus();
      return setError(issue.message);
    }
    if (!last) return go(step + 1);
    if (funnel.turnstile && !token) return setError("Please complete the verification below.");
    const website = new FormData(event.currentTarget).get("website");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...answers, website, token, utm: campaign() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!result.preview)
        track("application_submit", { path: result.next === funnel.book ? "call" : "education" });
      setComplete(
        result.preview
          ? "Preview saved locally. No information was sent to WVA."
          : "Thank you. We’ve received your application.",
      );
      setTimeout(() => router.replace(attributed(result.next)), 1600);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Network error. Please try again.");
      if (widget.current) {
        setToken("");
        window.turnstile?.reset(widget.current);
      }
    }
  }

  if (complete)
    return (
      <div className="panel follow" role="status">
        <CircleCheck />
        <h2>{complete}</h2>
        <p>Opening your next step…</p>
      </div>
    );
  return (
    <form onSubmit={submit} className="panel form-card">
      <div className="flex justify-between micro">
        <span>Trading assessment</span>
        <span>
          {step + 1} / {steps.length}
        </span>
      </div>
      <progress aria-label="Application progress" value={step + 1} max={steps.length} />
      <h2 tabIndex={-1} ref={title}>
        {steps[step].title}
      </h2>
      <div className="fields" key={step}>
        {step === 0 && (
          <>
            {select("experience", "How long have you been trading?")}
            {select("market", "What’s your primary trading market?")}
            {answers.market === "Other" && input("otherMarket", "Which market do you trade?")}
          </>
        )}
        {step === 1 && (
          <>
            {paragraph(
              "challenges",
              "What’s your biggest trading challenge right now?",
              "Think about your last difficult trading session.",
            )}
            {select("coached", "Have you worked with a trading mentor before?")}
            {answers.coached === "Yes" &&
              paragraph(
                "coachingHistory",
                "What was that experience like?",
                "What helped? What was missing?",
              )}
          </>
        )}
        {step === 2 && (
          <>
            {paragraph(
              "goals",
              "What would you like to improve over the next six months?",
              "Describe a skill or habit you’d like to develop.",
            )}
            {select("investment", "If this is a fit, can you invest at least $1,000 upfront?")}
            {select("timeline", "If the program is a fit, when could you start?")}
            {select("hours", "How many hours per week can you commit?")}
            {select("coachable", "Are you willing to follow a structured process and receive feedback?")}
            {select("intent", "What are you looking for?")}
            <p className="text-sm">
              The call is free. The six-month mentorship is $2,499 paid in full, or $1,000 upfront followed by
              three monthly payments of $500. There is no guaranteed financial outcome.
            </p>
          </>
        )}
        {last && (
          <>
            {input("name", "Full name")}
            {input("email", "Email address", "email")}
            {input("phone", "Phone number (include country code)", "tel")}
            <label className="consent">
              <input
                type="checkbox"
                name="consent"
                checked={!!answers.consent}
                required
                onChange={(e) => change("consent", e.target.checked)}
              />
              <span>
                I agree to be contacted by WVA by phone or email about my application. I have read the{" "}
                <Link href="/privacy" target="_blank">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link href="/terms" target="_blank">
                  Terms
                </Link>
                .
              </span>
            </label>
            <label className="consent">
              <input
                type="checkbox"
                name="marketing"
                checked={!!answers.marketing}
                onChange={(e) => change("marketing", e.target.checked)}
              />
              <span>Send me WVA education and promotional emails. I can unsubscribe anytime. (Optional)</span>
            </label>
            {funnel.turnstile && (
              <>
                <Script
                  src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                  onReady={() => setReady(true)}
                  onError={() => setError("Unable to load verification. Please refresh.")}
                />
                <div ref={challenge} />
              </>
            )}
          </>
        )}
      </div>
      <label className="trap" aria-hidden>
        Leave empty
        <input type="text" tabIndex={-1} autoComplete="off" name="website" />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        {step > 0 && (
          <button type="button" disabled={busy} onClick={() => go(step - 1)}>
            <ArrowLeft size={16} />
            Back
          </button>
        )}
        <button className="cta" type="submit" disabled={busy}>
          {busy ? "Submitting…" : last ? "Submit Application" : "Continue"}
          <ArrowRight size={18} />
        </button>
      </div>
    </form>
  );
}
