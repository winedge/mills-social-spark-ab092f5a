/* Beer pong rules and state. Kept free of three.js so the Play page can import
   it without downloading the 3D engine until someone opens the game. */

/* ------------------------------------------------------------------ */
/*  Shared mutable game state (driven by the React UI layer)           */
/* ------------------------------------------------------------------ */

export type Cup = {
  x: number;
  z: number;
  alive: boolean;
  wobble: number; // impulse energy for rim wobble
  wobblePhase: number;
  tip: number; // 0..1 tip-over on sink
  fade: number; // 1 = present, 0 = gone
  sinkT: number; // seconds since the sink started (-1 = not sinking)
  tipVel: number; // angular velocity of the tip-over (rad/s)
  tipDir: number; // -1 / 1 lateral direction the cup falls
  slide: number; // how far the cup has skidded while falling
  spinY: number; // yaw spin while it tumbles
  landed: boolean; // has it hit the table yet (clink played)
  /* how many balls have landed in this cup */
  hits: number;
  /* animated beer level (1 = full to the normal fill line) */
  level: number;
  /* level the beer is easing towards - each ball displaces more beer */
  levelTarget: number;
  /* 0..1 spill animation running down the outside of the cup */
  overflow: number;
};



export type Splash = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  foam: boolean;
};

export type PongState = {
  cups: Cup[];
  ball: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    sx: number; // spin
    sz: number;
    squash: number; // 0..1
  };
  flying: boolean;
  aim: number; // -1..1 lateral
  power: number; // 0..1
  charging: boolean;
  wind: number; // lateral acceleration
  shake: number;
  slowmo: number; // 0..1 time dilation strength
  splashes: Splash[];
  victory: boolean;
  orbit: number;
  /* drop-in animation: the ball is being funnelled into a cup */
  sink: { active: boolean; x: number; z: number; t: number; y0: number };
  /* crowd / arena intensity 0..1, ramps with combo and decays over time */
  hype: number;
  /* transient celebration pulse 0..1 (light strobe on a sink) */
  hypePulse: number;
  onSink?: (index: number) => void;
  onMiss?: () => void;
  onRim?: (strength: number) => void;
  onBounce?: () => void;
};

export const BALL_R = 0.03;
export const CUP_R = 0.065; // +30% vs previous
export const CUP_H = 0.17;
export const RACK_Z = -1.75;
/* approximate resting camera position - used as the audio listener */
export const LISTENER = { x: 0, y: 1.02, z: 2.2 };
export const BALL_HOME = { y: 0.34, z: 0.42 };
/* beer level a fresh cup is poured to, and how much each ball displaces */
export const BASE_LEVEL = 0.72;
/* how much beer each ball displaces - a nearly full cup brims on one ball,
   a lighter pour takes a second one and refills smoothly in between */
export const LEVEL_PER_BALL = 0.3;
const pourLevel = () => 0.55 + Math.random() * 0.25;



/* most cups ever on the table at once */
export const MAX_CUPS = 10;

/* cup formations, chosen by how many cups remain */
export function makeCups(formation: "triangle" | "diamond" | "line" | "tight" = "triangle") {
  const gap = CUP_R * 2 + 0.014;
  const cups: Cup[] = [];
  const push = (x: number, z: number) =>
    cups.push({
      x,
      z,
      alive: true,
      wobble: 0,
      wobblePhase: 0,
      tip: 0,
      fade: 1,
      sinkT: -1,
      tipVel: 0,
      tipDir: Math.random() < 0.5 ? -1 : 1,
      slide: 0,
      spinY: 0,
      landed: false,
      hits: 0,
      level: 0.2,
      levelTarget: pourLevel(),

      overflow: 0,
    });


  if (formation === "triangle") {
    const rows = [4, 3, 2, 1];
    let z = RACK_Z;
    rows.forEach((n) => {
      const startX = -((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) push(startX + i * gap, z);
      z += gap * 0.9;
    });
  } else if (formation === "diamond") {
    const rows = [1, 2, 1];
    let z = RACK_Z + gap * 0.4;
    rows.forEach((n) => {
      const startX = -((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) push(startX + i * gap, z);
      z += gap * 0.95;
    });
  } else if (formation === "line") {
    const n = 3;
    const startX = -((n - 1) * gap * 1.15) / 2;
    for (let i = 0; i < n; i++) push(startX + i * gap * 1.15, RACK_Z + gap * 0.6);
  } else {
    push(0, RACK_Z + gap * 0.5);
  }
  return cups;
}

export function makePong(): PongState {
  return {
    cups: makeCups(),
    ball: { x: 0, y: BALL_HOME.y, z: BALL_HOME.z, vx: 0, vy: 0, vz: 0, sx: 0, sz: 0, squash: 0 },
    flying: false,
    aim: 0,
    power: 0,
    charging: false,
    wind: 0,
    shake: 0,
    slowmo: 0,
    splashes: [],
    victory: false,
    orbit: 0,
    sink: { active: false, x: 0, z: 0, t: 0, y0: CUP_H },
    hype: 0,
    hypePulse: 0,
  };
}

export function launchVector(s: PongState) {
  const speed = 4.0 + s.power * 3.4;
  const lift = 0.9 - s.power * 0.08;
  const lateral = s.aim * 0.5;
  const k = speed / Math.hypot(lateral, lift, 1);
  return { vx: lateral * k, vy: lift * k, vz: -k };
}

/**
 * Cheap ballistic forecast used for aim-assist feedback.
 * Integrates the same gravity + wind model as the live step and reports how
 * close the predicted rim-crossing lands to the nearest surviving cup.
 * Returns null while the shot is too weak to leave the hand.
 */
export function predictAim(s: PongState): { x: number; z: number; dist: number; closeness: number } | null {
  if (s.power <= 0.08) return null;
  const v = launchVector(s);
  let x = s.ball.x;
  let y = BALL_HOME.y + s.power * 0.05;
  let z = BALL_HOME.z + s.power * 0.14;
  let vx = v.vx;
  let vy = v.vy;
  const vz = v.vz;
  const dt = 1 / 120;
  for (let i = 0; i < 400; i++) {
    vy -= 9.81 * dt;
    vx += s.wind * dt;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    if (vy < 0 && y <= CUP_H) break;
    if (y < 0) break;
  }
  let dist = Infinity;
  for (const c of s.cups) {
    if (!c.alive) continue;
    dist = Math.min(dist, Math.hypot(x - c.x, z - c.z));
  }
  if (!isFinite(dist)) return null;
  const range = CUP_R * 4.5;
  const closeness = Math.max(0, Math.min(1, 1 - dist / range));
  return { x, z, dist, closeness };
}

export function spawnSplash(s: PongState, x: number, z: number) {
  /* upward beer column - fast, narrow, driven straight out of the cup */
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.22;
    s.splashes.push({
      x: x + Math.cos(a) * 0.012,
      y: CUP_H * 0.82,
      z: z + Math.sin(a) * 0.012,
      vx: Math.cos(a) * r,
      vy: 2.4 + Math.random() * 1.6,
      vz: Math.sin(a) * r,
      life: 0,
      max: 0.6 + Math.random() * 0.4,
      foam: i % 4 === 0,
    });
  }
  /* wide crown of droplets thrown off the rim */
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.random() * 0.3;
    const r = 0.5 + Math.random() * 0.7;
    s.splashes.push({
      x: x + Math.cos(a) * CUP_R * 0.7,
      y: CUP_H * 0.92,
      z: z + Math.sin(a) * CUP_R * 0.7,
      vx: Math.cos(a) * r,
      vy: 1.1 + Math.random() * 1.3,
      vz: Math.sin(a) * r,
      life: 0,
      max: 0.5 + Math.random() * 0.5,
      foam: i % 3 === 0,
    });
  }
  /* slow, buoyant foam clumps that linger over the rim */
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.28;
    s.splashes.push({
      x: x + Math.cos(a) * CUP_R * 0.5,
      y: CUP_H * 0.95 + Math.random() * 0.03,
      z: z + Math.sin(a) * CUP_R * 0.5,
      vx: Math.cos(a) * r,
      vy: 0.5 + Math.random() * 0.7,
      vz: Math.sin(a) * r,
      life: 0,
      max: 0.9 + Math.random() * 0.6,
      foam: true,
    });
  }
}
