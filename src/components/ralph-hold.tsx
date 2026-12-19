import { useEffect, useRef } from "react";
import ralphHold from "@/assets/ralph-hold.png";

/**
 * Wreck-It Ralph holding on to the right edge of the Play page as you scroll.
 * The artwork came from the character's rights holder for promotional use.
 * Decorative only: hidden from screen readers, pointer-transparent, and shown
 * on large screens only. He slides down the right edge (the scrollbar side)
 * as the page scrolls, and tilts a little with each scroll step, then settles.
 */
const MIN_THUMB = 48; // smallest scrollbar thumb the browser draws, in px
const GRIP_AT = 0.35; // where his top hand sits, as a share of his height

export function RalphHold() {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let last = window.scrollY;
    let settle = 0;
    const onScroll = () => {
      const view = window.innerHeight;
      const docH = document.documentElement.scrollHeight;
      // Width of the browser's scrollbar: he sits over that column so his hands grip it.
      const scrollbarW = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      el.style.right = `-${scrollbarW}px`;

      // Match the scrollbar thumb: its size and where it sits on the track.
      const thumb = Math.max(MIN_THUMB, (view * view) / docH);
      const max = Math.max(1, docH - view);
      const progress = Math.min(1, Math.max(0, window.scrollY / max));
      const thumbTop = progress * (view - thumb);
      el.style.top = `${thumbTop + thumb / 2 - el.offsetHeight * GRIP_AT}px`;

      const y = window.scrollY;
      if (!reduceMotion) {
        const delta = y - last;
        el.style.transform = `rotate(${Math.max(-8, Math.min(8, delta * 0.4))}deg)`;
        window.clearTimeout(settle);
        settle = window.setTimeout(() => {
          el.style.transform = "rotate(0deg)";
        }, 160);
      }
      last = y;
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.clearTimeout(settle);
    };
  }, []);

  return (
    <img
      ref={ref}
      src={ralphHold}
      alt=""
      aria-hidden="true"
      draggable={false}
      className="hidden lg:block fixed right-0 z-[60] h-[min(20vh,175px)] w-auto origin-right pointer-events-none select-none transition-transform duration-300 ease-out"
    />
  );
}
