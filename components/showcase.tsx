import Image from "next/image";
import {
  ArrowUpRight,
  BookOpen,
  ChartCandlestick,
  ClipboardList,
  MessageSquareText,
  Users,
  Video,
} from "lucide-react";
import { brand, founder, funnel, media, program } from "@/lib/site";
import { Mark } from "./brand";
import { PriceChart } from "./charts";

export function Dashboard() {
  if (media.dashboard)
    return (
      <Image
        src={media.dashboard}
        width={960}
        height={670}
        alt="WVA course dashboard"
        className="rounded-2xl"
      />
    );
  return (
    <figure className="dashboard panel" aria-label="Illustrative student dashboard">
      <div className="flex items-center justify-between">
        <Mark />
        <span className="micro">Dashboard mockup</span>
      </div>
      <div className="dash-content">
        <div className="dash-rail" aria-hidden>
          <BookOpen />
          <ChartCandlestick />
          <Users />
          <ClipboardList />
        </div>
        <div>
          <span className="eyebrow">Curriculum / ICE Method</span>
          <h3>Reading a liquidity sweep</h3>
          <PriceChart stage={1} />
          <div className="dash-row">
            <Video />
            Workshop replay <span>Confirmation</span>
          </div>
          <div className="dash-row">
            <ClipboardList />
            Trading journal <span>Review checklist</span>
          </div>
        </div>
      </div>
    </figure>
  );
}

export function Stories() {
  const stories = media.stories.filter((s) => s.verified && (s.video || s.quote || s.image));
  return (
    <section className="wrap block-section reveal center" id="stories">
      <div className="eyebrow">Student stories</div>
      <h2>{program.storiesTitle}</h2>
      {stories.length > 0 ? (
        <div className="stories" tabIndex={0} role="region" aria-label="Student stories">
          {stories.map((s) => (
            <article className="panel" key={s.attribution + s.category}>
              <span className="micro">{s.category}</span>
              {s.video && (
                <video
                  controls
                  playsInline
                  preload="none"
                  poster={s.image}
                  src={s.video}
                  aria-label={s.attribution}
                >
                  {s.captions && <track src={s.captions} kind="captions" srcLang="en" label="English" />}
                </video>
              )}
              {s.image && !s.video && (
                <Image src={s.image} alt={s.alt || s.category} width={540} height={680} unoptimized />
              )}
              {s.quote && <blockquote>“{s.quote}”</blockquote>}
              <strong>{s.attribution}</strong>
            </article>
          ))}
        </div>
      ) : (
        <div className="community panel">
          <MessageSquareText size={32} />
          <div>
            <h3>Get to know the WVA community.</h3>
            <p>
              Student stories will appear here once verified and shared with permission. In the meantime, meet
              the traders behind the screens.
            </p>
          </div>
          <a href={funnel.community}>
            Join for free <ArrowUpRight size={18} />
          </a>
        </div>
      )}
      <p className="fine">{program.disclaimer}</p>
    </section>
  );
}

export function Founder() {
  return (
    <section className="band" id="founder">
      <div className="wrap block-section reveal founder">
        <div className="photos">
          <div className="portrait">
            <Image
              src={media.portrait}
              alt={brand.founder}
              fill
              sizes="(max-width: 500px) calc(100vw - 40px), 502px"
              className="object-cover"
            />
            <div>
              <strong>{brand.founder}</strong>
              <span>Founder · {brand.name}</span>
            </div>
          </div>
          <div className="gallery">
            {media.gallery.map((photo) => (
              <div key={photo.src}>
                <Image
                  src={photo.src}
                  alt={photo.label}
                  fill
                  sizes="(max-width: 500px) 30vw, 161px"
                  className="object-cover"
                  style={{ objectPosition: photo.position }}
                />
              </div>
            ))}
          </div>
        </div>
        <div>
          <span className="eyebrow">A note from Abel</span>
          <h2>{founder.title}</h2>
          <ol>
            {founder.chapters.map(([title, text]) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <blockquote>“{founder.quote}”</blockquote>
        </div>
      </div>
    </section>
  );
}
