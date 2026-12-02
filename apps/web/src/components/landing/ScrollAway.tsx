"use client";

import { useEffect, useRef, type ReactNode } from "react";

// The hero's words leave slowly: they move at about half the page's speed and fade as they go,
// so they seem to sit further back than the riverbank in front of them.
export function ScrollAway({ children, className = "" }: { children: ReactNode; className?: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = el.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, window.innerHeight);
        node.style.transform = `translateY(${y * 0.45}px)`;
        node.style.opacity = String(Math.max(0, 1 - y / (window.innerHeight * 0.55)));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={el} className={className} style={{ willChange: "transform, opacity" }}>
      {children}
    </div>
  );
}
