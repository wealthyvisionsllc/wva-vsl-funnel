import {
  BookOpenCheck,
  CalendarCheck2,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  CircleDollarSign,
  Compass,
  Cross,
  HeartPulse,
  Layers,
  ListChecks,
  MessagesSquare,
  Plus,
  Shuffle,
  UsersRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand";
import { Artwork, MarketBackdrop } from "@/components/charts";
import { Method, Motion, Navigation, Roadmap } from "@/components/interactive";
import { Player } from "@/components/player";
import { Dashboard, Founder, Stories } from "@/components/showcase";
import { CTA } from "@/components/tracking";
import { faith, faq, fit, funnel, hero, journey, method, nextStep, pain, program, skills } from "@/lib/site";

const trustIcons = [CalendarCheck2, UsersRound, Layers, Cross];
const obstacles = [ChartNoAxesCombined, HeartPulse, Shuffle, CircleDollarSign, ListChecks, Compass];
const process = [BookOpenCheck, CalendarCheck2, MessagesSquare];

function Hero() {
  return (
    <div className="opening">
      <MarketBackdrop />
      <header className="wrap site-header">
        <Logo />
        <Navigation />
        <CTA compact source="nav">
          Apply Now
        </CTA>
      </header>
      <section id="hero" className="hero center">
        <div className="kicker">
          <i />
          {hero.pre}
        </div>
        <h1>
          {hero.title} <span>{hero.accent}</span>
        </h1>
        <p>{hero.subtitle}</p>
        <Player />
        <CTA source="hero" />
        <small>{hero.note}</small>
        <ul className="trust wrap">
          {hero.trust.map((text, i) => {
            const Icon = trustIcons[i];
            return (
              <li key={text}>
                <Icon />
                {text}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export default function Home() {
  return (
    <main id="main">
      <Hero />
      <section className="wrap block-section center reveal">
        <span className="eyebrow">The consistency gap</span>
        <h2>{pain.title}</h2>
        <div className="pain-grid">
          {pain.points.map((point, i) => {
            const Icon = obstacles[i];
            return (
              <div key={point}>
                <Icon />
                <p>{point}</p>
              </div>
            );
          })}
        </div>
        <p className="statement">{pain.close}</p>
      </section>
      <section className="band">
        <div className="wrap block-section center reveal">
          <span className="eyebrow">The foundation</span>
          <h2>{skills.title}</h2>
          <div className="cards">
            {skills.items.map(([title, copy], i) => (
              <article key={title} className="panel skill">
                <Artwork index={i} />
                <div>
                  <span className="micro">Skill / 0{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="note">{skills.close}</p>
        </div>
      </section>
      <section className="wrap block-section reveal center" id="method">
        <span className="eyebrow">The ICE Method</span>
        <h2>{method.title}</h2>
        <Method />
        <p className="statement">{method.close}</p>
        <p className="mt-3">{method.warning}</p>
      </section>
      <section className="band">
        <div className="wrap block-section center reveal">
          <span className="eyebrow">Six-month development roadmap</span>
          <h2>{journey.title}</h2>
          <p className="intro">{journey.intro}</p>
          <Roadmap />
        </div>
      </section>
      <section className="wrap block-section reveal center" id="mentorship">
        <span className="eyebrow">Inside the VIP mentorship</span>
        <h2>{program.title}</h2>
        <div className="program">
          <Dashboard />
          <ul className="list">
            {program.benefits.map((text) => (
              <li key={text}>
                <CheckCheck />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <CTA source="mentorship">{funnel.mentorshipCta}</CTA>
      </section>
      <Stories />
      <Founder />
      <section className="wrap block-section center faith reveal">
        <Cross />
        <h2>{faith.title}</h2>
        <blockquote>
          “{faith.verse}”<cite className="eyebrow">{faith.reference}</cite>
        </blockquote>
        <p className="intro">{faith.text}</p>
      </section>
      <section className="wrap block-section center reveal">
        <span className="eyebrow">Finding the right fit</span>
        <h2>{fit.title}</h2>
        <div className="comparison">
          {[fit.yes, fit.no].map((list, i) => (
            <div key={i} className="panel">
              <h3>{i ? "This isn't for you if:" : "This is for you if:"}</h3>
              <ul className="list">
                {list.map((text) => (
                  <li key={text}>
                    {i ? <X /> : <Check />}
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="band">
        <div className="wrap block-section center reveal">
          <span className="eyebrow">How to apply</span>
          <h2>{nextStep.title}</h2>
          <ol className="cards process">
            {nextStep.steps.map((text, i) => {
              const Icon = process[i];
              return (
                <li key={text}>
                  <Icon />
                  <span className="micro">Step 0{i + 1}</span>
                  {text}
                </li>
              );
            })}
          </ol>
          <p className="intro">{nextStep.details}</p>
          <CTA source="process" />
        </div>
      </section>
      <section className="wrap block-section faq reveal" id="faq">
        <div>
          <span className="eyebrow">FAQ</span>
          <h2>Frequently Asked Questions</h2>
        </div>
        <div>
          {faq.map(([q, a]) => (
            <details name="faq" key={q}>
              <summary>
                {q}
                <Plus size={19} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="center block-section final" id="final">
        <div className="wrap reveal">
          <h2>{nextStep.final}</h2>
          <p className="intro">{nextStep.close}</p>
          <CTA source="closing" />
        </div>
      </section>
      <Motion />
    </main>
  );
}
