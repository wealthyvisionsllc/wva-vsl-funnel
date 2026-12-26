"use client";

export function StoryVideo({
  src,
  poster,
  captions,
  label,
}: {
  src: string;
  poster?: string;
  captions?: string;
  label: string;
}) {
  return (
    <video
      controls
      playsInline
      preload="none"
      poster={poster}
      src={src}
      aria-label={label}
      onPlay={(event) => {
        const current = event.currentTarget;
        current.closest("#stories")?.querySelectorAll("video").forEach((video) => {
          if (video !== current) video.pause();
        });
      }}
    >
      {captions && <track src={captions} kind="captions" srcLang="en" label="English" />}
    </video>
  );
}
