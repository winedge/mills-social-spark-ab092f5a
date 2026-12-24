import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { driftFlake, flakeCount, isSnowing, newFlake, type Flake } from "@/lib/snow";

/** Let the page load and settle before the snow starts. */
const START_DELAY_MS = 1500;

/**
 * Light snow over the public pages until Christmas is over (see lib/snow).
 * It ignores clicks and touches, sits under the header, menus and pop-ups,
 * fades away while someone fills in a form, and never runs for visitors who
 * asked their device for less motion.
 */
export function Snowfall() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [on, setOn] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isSnowing(pathname) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setOn(false);
    const t = window.setTimeout(() => setOn(true), START_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!on || !canvas || !ctx) return;

    // One soft-edged flake, drawn once and reused at every size.
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 32;
    const s = sprite.getContext("2d")!;
    const glow = s.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.5, "rgba(250,252,255,0.8)");
    glow.addColorStop(1, "rgba(235,244,255,0)");
    s.fillStyle = glow;
    s.fillRect(0, 0, 32, 32);

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = flakeCount(width, height);
      flakes = [...flakes.slice(0, count), ...Array.from({ length: Math.max(0, count - flakes.length) }, () => newFlake(width, height))];
    };
    resize();
    window.addEventListener("resize", resize);

    let frame = 0;
    let last = performance.now();
    let strength = 0; // fades in at the start, and out while typing
    const draw = (now: number) => {
      if (!isSnowing(window.location.pathname)) return setOn(false); // Christmas ended with the page open
      const dt = Math.min((now - last) / 1000, 0.05); // no jump after the tab was in the background
      last = now;
      const typing = document.activeElement?.matches("input, textarea, select");
      strength = Math.max(0, Math.min(1, strength + (typing ? -dt * 2 : dt / 2)));
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        driftFlake(f, dt, now / 1000, width, height);
        const size = 3.5 + f.depth * 7;
        ctx.globalAlpha = strength * (0.55 + f.depth * 0.3);
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [on]);

  return on ? <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full print:hidden" /> : null;
}
