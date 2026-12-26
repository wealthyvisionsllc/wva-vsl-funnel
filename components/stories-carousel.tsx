"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { StudentStory } from "@/lib/site";
import { StoryVideo } from "./story-video";

export function StoriesCarousel({ stories }: { stories: StudentStory[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(1);
  const last = Math.max(0, stories.length - visible);

  function go(next: number) {
    const node = rail.current;
    const card = node?.querySelector("article");
    if (!node || !card) return;
    const gap = Number.parseFloat(getComputedStyle(node).columnGap || getComputedStyle(node).gap) || 0;
    const target = Math.max(0, Math.min(next, stories.length - visible));
    node.querySelectorAll("video").forEach((video) => video.pause());
    node.scrollTo({
      left: target * (card.clientWidth + gap),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    setIndex(target);
  }

  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    const sync = () => {
      const card = node.querySelector("article");
      if (!card) return;
      const gap = Number.parseFloat(getComputedStyle(node).columnGap || getComputedStyle(node).gap) || 0;
      const count = Math.max(1, Math.round((node.clientWidth + gap) / (card.clientWidth + gap)));
      setVisible(count);
      const next = Math.round(node.scrollLeft / (card.clientWidth + gap));
      setIndex(Math.min(next, Math.max(0, stories.length - count)));
    };
    sync();
    node.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      node.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [stories.length]);

  return (
    <div className="stories-carousel">
      <div
        className="stories"
        ref={rail}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Student stories"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            go(index + 1);
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            go(index - 1);
          }
        }}
      >
        {stories.map((story, i) => (
          <article
            className="panel"
            key={story.attribution + story.category}
            aria-label={`${i + 1} of ${stories.length}`}
          >
            <span className="micro">{story.category}</span>
            {story.video && (
              <StoryVideo
                src={story.video}
                poster={story.image}
                captions={story.captions}
                label={story.attribution}
              />
            )}
            {story.image && !story.video && (
              <Image src={story.image} alt={story.alt || story.category} width={540} height={680} unoptimized />
            )}
            {story.quote && <blockquote>“{story.quote}”</blockquote>}
            <strong>{story.attribution}</strong>
          </article>
        ))}
      </div>
      <div className="stories-controls">
        <button type="button" aria-label="Previous stories" disabled={index <= 0} onClick={() => go(index - 1)}>
          <ChevronLeft size={20} />
        </button>
        <div className="stories-dots" role="tablist" aria-label="Story slides">
          {Array.from({ length: last + 1 }, (_, i) => (
            <button
              type="button"
              key={stories[i].attribution + stories[i].category}
              role="tab"
              aria-label={`Show stories starting with ${stories[i].attribution}`}
              aria-selected={i === index}
              className={i === index ? "active" : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <button type="button" aria-label="Next stories" disabled={index >= last} onClick={() => go(index + 1)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <p className="stories-status" aria-live="polite">
        {stories[index]?.attribution} · {index + 1} of {stories.length}
      </p>
    </div>
  );
}
