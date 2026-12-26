"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, Menu, X } from "lucide-react";
import { journey, method } from "@/lib/site";
import { CTA } from "./tracking";
import { PriceChart } from "./charts";

export function Navigation() {
  const [open, setOpen] = useState(false);
  return (
    <div className="navigation" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <button
        aria-label="Toggle navigation"
        aria-expanded={open}
        aria-controls="links"
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav id="links" aria-label="Main" className={open ? "open" : ""}>
        {[
          ["method", "The ICE Method"],
          ["mentorship", "Mentorship"],
          ["stories", "Stories"],
          ["founder", "About Abel"],
          ["faq", "FAQ"],
        ].map(([id, title]) => (
          <a href={`#${id}`} key={id} onClick={() => setOpen(false)}>
            {title}
          </a>
        ))}
      </nav>
    </div>
  );
}

export function Motion() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("entered");
          observer.unobserve(entry.target);
        }
      });
    });
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    const hero = document.getElementById("hero");
    const end = document.getElementById("final");
    const otherActions = Array.from(document.querySelectorAll(".block-section .cta"));
    function update() {
      const show =
        !!hero &&
        !!end &&
        innerWidth <= 680 &&
        hero.getBoundingClientRect().bottom < 0 &&
        end.getBoundingClientRect().top > innerHeight;
      setVisible(
        show &&
          !otherActions.some((action) => {
            const box = action.getBoundingClientRect();
            return box.top < innerHeight && box.bottom > 0;
          }),
      );
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return visible ? (
    <div className="sticky-cta">
      <CTA source="mobile-sticky" />
    </div>
  ) : null;
}

export function Method() {
  const [step, setStep] = useState(0);
  return (
    <div className="method-grid">
      <div className="steps">
        {method.steps.map(([title, text], i) => (
          <button key={title} aria-pressed={step === i} onClick={() => setStep(i)}>
            <span className="initial">{title[0]}</span>
            <span>
              <strong>{title}</strong>
              {text}
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
      <figure className="panel chart-panel">
        <div className="flex justify-between items-center micro">
          <span>ICE / 0{step + 1}</span>
          <span>Illustrative chart</span>
        </div>
        <PriceChart stage={step} />
        <figcaption aria-live="polite">{method.steps[step][2]}</figcaption>
      </figure>
    </div>
  );
}

export function Roadmap() {
  const [active, setActive] = useState(0);
  const month = journey.months[active];
  const detail = (
    <div className="panel month-detail" aria-live="polite">
      <div>
        <span className="eyebrow">
          Month 0{active + 1} / {month[0]}
        </span>
        <h3>{month[1]}</h3>
        <p>{month[2]}</p>
      </div>
      <div className="deliverable">
        <BookOpen />
        <span>
          What you’ll build<strong>{month[3]}</strong>
        </span>
      </div>
      <button
        type="button"
        aria-label={active === 5 ? "Start again" : "Next month"}
        onClick={() => {
          const next = (active + 1) % 6;
          setActive(next);
          document.getElementById(`month-${next}`)?.focus({ preventScroll: true });
        }}
      >
        <ArrowRight />
      </button>
    </div>
  );
  return (
    <>
      <div className="months">
        {journey.months.map(([name], i) => (
          <div key={name}>
            <button id={`month-${i}`} aria-pressed={i === active} onClick={() => setActive(i)}>
              <span className="month-node" />
              <span className="micro">Month 0{i + 1}</span>
              <strong>{name}</strong>
            </button>
            {i === active && <div className="mobile-detail">{detail}</div>}
          </div>
        ))}
      </div>
      <div className="desktop-detail">{detail}</div>
    </>
  );
}
