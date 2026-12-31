/** Midnight at the end of Christmas Day in Tempe (Arizona is UTC-7 all year). Move it to bring the snow back. */
export const SNOW_ENDS = Date.parse("2026-12-26T00:00:00-07:00");

/** Snow falls on the public pages until Christmas is over; staff and guest Wi-Fi pages stay plain. */
export const isSnowing = (pathname: string, now = Date.now()) =>
  now < SNOW_ENDS && !/^\/(admin|join|wifi)(\/|$)/.test(pathname);

export type Flake = { x: number; y: number; depth: number; phase: number };

/** Sparse on purpose, so the page stays easy to read: about 40 on a phone, 130 at most. */
export const flakeCount = (width: number, height: number) => Math.min(130, Math.round((width * height) / 8000));

/** Most flakes are far away: small, slow and faint. A few pass closer. */
export const newFlake = (width: number, height: number, random = Math.random): Flake => ({
  x: random() * width,
  y: random() * height,
  depth: random() ** 2,
  phase: random() * Math.PI * 2,
});

/** Move a flake by dt seconds: near ones fall faster, all sway, and a slow breeze comes and goes. */
export function driftFlake(f: Flake, dt: number, time: number, width: number, height: number) {
  const breeze = Math.sin(time * 0.13) * 9 + Math.sin(time * 0.31 + 1) * 5;
  const sway = Math.sin(time * (0.5 + f.depth * 0.5) + f.phase) * (5 + f.depth * 9);
  f.x += (breeze * (0.4 + f.depth) + sway) * dt;
  f.y += (22 + f.depth * 48) * dt;
  const edge = 12;
  if (f.y > height + edge) f.y = -edge;
  if (f.x > width + edge) f.x = -edge;
  else if (f.x < -edge) f.x = width + edge;
}
