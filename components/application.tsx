"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CircleCheck } from "lucide-react";
import {
  type Answers,
  background,
  contact,
  identity,
  questions,
  readiness,
  trading,
} from "@/lib/assessment";
import { funnel } from "@/lib/site";
import { attributed, attribution, campaign, identifyContact, track } from "./tracking";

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
  { title: "How can we reach you?", schema: identity },
  { title: "Your trading experience", schema: trading },
  { title: "Your commitment and goals", schema: background },
  { title: "Investment readiness", schema: readiness },
  { title: "Finish your application", schema: contact },
];

export default function ApplicationForm() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({ marketing: false, consent: false, followUp: false });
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
  const needsChallenge = !!funnel.turnstile && (step === 0 || last);

  useEffect(() => {
    if (!needsChallenge || !ready || !challenge.current || !window.turnstile) return;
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
  }, [ready, needsChallenge, step]);

  function change(key: keyof Answers, value: string | boolean) {
    if (!started.current) {
      track("application_start");
      started.current = true;
    }
    setAnswers((old) => ({
      ...old,
      [key]: value,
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
  function input(key: "email" | "phone" | "firstName" | "lastName", label: string, type = "text") {
    return (
      <label>
        {label}
        <input
          type={type}
          name={key}
          autoComplete={key === "phone" ? "tel" : key === "email" ? "email" : key === "firstName" ? "given-name" : "family-name"}
          required
          maxLength={key === "email" ? 254 : key === "phone" ? 28 : 100}
          value={String(answers[key] || "")}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  async function captureStart(website: FormDataEntryValue | null) {
    const response = await fetch("/api/apply/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: answers.firstName,
        email: answers.email,
        phone: answers.phone,
        followUp: answers.followUp,
        website,
        token,
        utm: campaign(),
        attribution: attribution(),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    identifyContact(String(answers.email || ""), String(answers.firstName || ""));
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
    const website = new FormData(event.currentTarget).get("website");
    if (step === 0) {
      if (funnel.turnstile && !token) return setError("Please complete the verification below.");
      setBusy(true);
      setError("");
      try {
        await captureStart(website);
        setBusy(false);
        go(1);
      } catch (err) {
        setBusy(false);
        setError(err instanceof Error ? err.message : "Network error. Please try again.");
        if (widget.current) {
          setToken("");
          window.turnstile?.reset(widget.current);
        }
      }
      return;
    }
    if (!last) {
      const next = step + 1;
      go(next);
      if (next === 2 || next === 3)
        void fetch("/api/apply/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage: next === 2 ? "step-2" : "step-3", email: answers.email }),
        }).catch(() => {});
      return;
    }
    if (funnel.turnstile && !token) return setError("Please complete the verification below.");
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
            {input("firstName", "First name")}
            {input("email", "Email address", "email")}
            {input("phone", "Phone number (include country code)", "tel")}
            <label className="consent">
              <input
                type="checkbox"
                name="followUp"
                checked={!!answers.followUp}
                required
                onChange={(e) => change("followUp", e.target.checked)}
              />
              <span>
                We’ll follow up by email about your application. You can unsubscribe anytime. I have read the{" "}
                <Link href="/privacy" target="_blank">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          </>
        )}
        {step === 1 && (
          <>
            {select("experience", "How long have you been trading?")}
            {select("challenge", "What is your biggest challenge in trading right now?")}
          </>
        )}
        {step === 2 && (
          <>
            {select("commitment", "Are you serious about becoming a profitable trader?")}
            {select("goals", "What do you hope to gain from working with Abel and the Wealthy Visions team?")}
            {select("time", "How much time per day can you dedicate to trading?")}
          </>
        )}
        {step === 3 && (
          <>
            {select("income", "What is your current monthly income?")}
            <p className="text-sm">
              We ask this to make sure you have trading capital, or can afford to pay for funded accounts.
            </p>
            {select("investment", "Are you ready and able to invest in yourself to become a profitable trader?")}
            <p className="text-sm">
              Joining the Wealthy Visions Ecosystem requires an investment in yourself and your trading future.
            </p>
            {select("timeline", "When are you ready to start if this is a fit?")}
          </>
        )}
        {last && (
          <>
            {input("lastName", "Last name")}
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
          </>
        )}
        {needsChallenge && (
          <>
            <Script
              src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
              onReady={() => setReady(true)}
              onError={() => setError("Unable to load verification. Please refresh.")}
            />
            <div ref={challenge} />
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
