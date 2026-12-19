import { useEffect, useRef } from "react";

/**
 * Pac-Man chasing a dot along the header's bottom line (Play page only).
 * Drawn on a canvas each frame. Pellets Pac-Man has passed are simply not drawn,
 * so the strip restarts cleanly at the left edge each lap.
 * The chomp sound is synthesised with the Web Audio API, so no audio file is
 * downloaded. Browsers block sound until the visitor interacts with the page, so
 * the sound switches on at their first click, tap or key press anywhere on it.
 */
const SPEED = 120; // css px per second
const MARGIN = 120; // distance off-screen before the lap restarts
const PELLET_GAP = 22; // space between pellets
const PAC_RADIUS = 11;
const CHASE_DISTANCE = 90; // how far ahead of Pac-Man the dot runs

function playChomp(ctx: AudioContext, flip: boolean) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = flip ? 260 : 420;
  const end = flip ? 560 : 300;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(start, now);
  osc.frequency.exponentialRampToValueAtTime(end, now + 0.1);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function PacmanStrip() {
  const ref = useRef<HTMLCanvasElement>(null);
  const soundRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);

  // Turn the sound on at the visitor's first click, tap or key press.
  useEffect(() => {
    const unlock = () => {
      if (!audioRef.current) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioRef.current = new AudioCtor();
      }
      void audioRef.current.resume();
      soundRef.current = true;
      unlockEvents.forEach((name) => window.removeEventListener(name, unlock));
    };
    const unlockEvents = ["pointerdown", "keydown"] as const;
    unlockEvents.forEach((name) => window.addEventListener(name, unlock));
    return () => {
      unlockEvents.forEach((name) => window.removeEventListener(name, unlock));
      void audioRef.current?.close();
      audioRef.current = null;
      soundRef.current = false;
    };
  }, []);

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

    let lastCell = Number.NaN;

    const draw = (ms: number) => {
      const cy = height / 2;
      const lap = width + MARGIN * 2;
      const pacX = -MARGIN + ((ms / 1000) * SPEED) % lap;

      // One chomp each time Pac-Man moves past a pellet. Large jumps (the lap
      // restarting) are skipped so the wrap-around doesn't play a stray sound.
      const cell = Math.floor(pacX / PELLET_GAP);
      if (cell !== lastCell) {
        const audio = audioRef.current;
        if (
          soundRef.current &&
          audio &&
          audio.state === "running" &&
          Math.abs(cell - lastCell) < 4
        ) {
          playChomp(audio, (cell & 1) === 0);
        }
        lastCell = cell;
      }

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
