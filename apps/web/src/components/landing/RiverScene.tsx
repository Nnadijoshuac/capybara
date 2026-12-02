"use client";

import { useEffect, useRef } from "react";

// The hero's riverbank, built from separate layers so it has depth. Capybaras live at the water's
// edge in South American wetlands, grazing on grass and resting by rivers, so that is where ours
// sits, holding on to its share.
//
// Each layer moves at its own speed as the page scrolls: the far hills lag the most, the reeds in
// front keep pace with the page. Positions are percentages of a 16:9 stage pinned to the bottom of the hero.
type Layer = {
  src: string;
  alt?: string;
  /** Left and top as % of the stage, width as % of the stage width. */
  x: number;
  y: number;
  w: number;
  /** How fast it drifts up while scrolling. 0 is fixed, higher is nearer. */
  depth: number;
  motion?: "sway" | "drift" | "bob" | "hover";
  /** Sky things: on a phone the hero draws its own, above the words, so these hide there. */
  sky?: boolean;
};

const layers: Layer[] = [
  { src: "/hero/hills.webp", x: 0, y: 0, w: 100, depth: 0.05 },
  { src: "/hero/cloud.webp", x: 15, y: 12, w: 13, depth: 0.08, motion: "drift", sky: true },
  { src: "/hero/bird.webp", x: 71, y: 18, w: 7, depth: 0.12, motion: "bob", sky: true },
  { src: "/hero/river.webp", x: 0, y: 0, w: 100, depth: 0.15 },
  { src: "/hero/lilies.webp", x: 32, y: 83, w: 14, depth: 0.2 },
  { src: "/hero/dragonfly.webp", x: 55, y: 57, w: 5.5, depth: 0.22, motion: "hover" },
  {
    src: "/hero/capybara.webp",
    alt: "A capybara sitting at the river's edge, hugging its share",
    x: 62.5,
    y: 52,
    w: 26,
    depth: 0.25,
  },
  { src: "/hero/reeds.webp", x: 0, y: 0, w: 100, depth: 0.4, motion: "sway" },
];

export function RiverScene() {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // Past the hero nothing here is visible, so stop moving it.
        if (window.scrollY < window.innerHeight * 1.2) el.style.setProperty("--scroll", String(window.scrollY));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // The cursor tilts the scene: each layer slides away from the pointer by its depth, so near
    // things move more than far ones. Mouse only; a finger on a phone would just jitter it.
    const fine = window.matchMedia("(pointer: fine)").matches;
    let tilt = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(tilt);
      tilt = requestAnimationFrame(() => {
        el.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(tilt);
    };
  }, []);

  // On a phone the stage is zoomed out to 760px and pinned so the capybara sits at the right edge
  // of the screen, with the reeds and grass coming in from the left.
  return (
    <div
      ref={stage}
      className="pointer-events-none absolute -bottom-[6%] z-[2] max-sm:-bottom-[1%] left-1/2 aspect-[16/9] w-[max(100%,1100px)] -translate-x-1/2 max-sm:left-[calc(100%-680px)] max-sm:w-[760px] max-sm:translate-x-0"
    >
      {layers.map((l) => (
        <div
          key={l.src}
          className={l.sky ? "absolute max-sm:hidden" : "absolute"}
          style={{
            left: `${l.x}%`,
            top: `${l.y}%`,
            width: `${l.w}%`,
            // Scroll: far layers sink and lag behind the page, near ones keep pace. Sinking tucks
            // their lower edge under the hero instead of opening a gap. No easing, or it smears.
            transform: `translateY(calc(var(--scroll, 0) * ${(0.45 - l.depth).toFixed(2)}px))`,
          }}
        >
          {/* The cursor tilt sits on its own wrapper so only it is eased. */}
          <div
            style={{
              transform: `translate(calc(var(--mx, 0) * ${-l.depth * 20}px), calc(var(--my, 0) * ${-l.depth * 10}px))`,
              transition: "transform 0.6s var(--ease-out)",
            }}
          >
            {/* Plain img: these are pre-sized webp layers and the stage scales them, so the image optimizer would only add requests. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={l.src} alt={l.alt ?? ""} className={`block w-full ${l.motion ? `scene-${l.motion}` : ""}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** On a phone the sky sits above the headline, sized to the screen instead of the river stage. */
export function PhoneSky() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[24%] sm:hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hero/cloud.webp" alt="" className="scene-drift absolute left-[7%] top-[22%] w-[34%]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hero/cloud.webp" alt="" className="absolute right-[10%] top-[52%] w-[18%] opacity-70" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hero/bird.webp" alt="" className="scene-bob absolute right-[12%] top-[14%] w-[14%]" />
    </div>
  );
}
