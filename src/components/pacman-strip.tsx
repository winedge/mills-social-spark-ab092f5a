import { useEffect, useRef } from "react";

/**
 * Pac-Man chasing a dot along the bottom of the header (Play page only).
 * Drawn on a canvas each frame. Pellets Pac-Man has passed are simply not drawn,
 * so the strip restarts cleanly at the left edge each lap.
 */
const SPEED = 120; // css px per second
const MARGIN = 120; // distance off-screen before the lap restarts
const PELLET_GAP = 22; // space between pellets
const PAC_RADIUS = 11;
const CHASE_DISTANCE = 90; // how far ahead of Pac-Man the dot runs

export function PacmanStrip() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener("resize", fit);

    const draw = (ms: number) => {
      const cy = height / 2;
      const lap = width + MARGIN * 2;
      const pacX = -MARGIN + ((ms / 1000) * SPEED) % lap;

      ctx.clearRect(0, 0, width, height);

      // Pellets still ahead of Pac-Man.
      ctx.fillStyle = "#fde68a";
      for (let x = PELLET_GAP; x < width; x += PELLET_GAP) {
        if (x > pacX + PAC_RADIUS) {
          ctx.beginPath();
          ctx.arc(x, cy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // The dot Pac-Man is chasing: a pulsing glow just ahead.
      const dotX = pacX + CHASE_DISTANCE;
      if (dotX < width + 10) {
        const pulse = 1 + 0.15 * Math.sin(ms / 120);
        ctx.save();
        ctx.shadowColor = "#fde68a";
        ctx.shadowBlur = 10;
        ctx.fillStyle = "#fff7c2";
        ctx.beginPath();
        ctx.arc(dotX, cy, 4.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pac-Man with a chomping mouth, facing right.
      const mouth = 0.08 + 0.32 * Math.abs(Math.sin((ms / 1000) * Math.PI * 4));
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.moveTo(pacX, cy);
      ctx.arc(pacX, cy, PAC_RADIUS, mouth, Math.PI * 2 - mouth);
      ctx.closePath();
      ctx.fill();
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    if (reduceMotion) {
      draw(2000);
    } else {
      const frame = (ms: number) => {
        draw(ms);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
    };
  }, []);

  // Centred on the header's bottom border (the nav is a positioned element, so
  // this sits on that line instead of taking up its own band).
  return (
    <div
      className="absolute inset-x-0 top-full -translate-y-1/2 h-6 pointer-events-none"
      aria-hidden="true"
    >
      <canvas ref={ref} className="block w-full h-full" />
    </div>
  );
}
