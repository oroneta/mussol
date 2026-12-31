import { random, type Random } from "./random.ts";

/** One voxel is one metre. x to the east, y to the north, z up. `ground` is the first free layer outdoors. */
export interface World {
  id: SiteId; name: string; brief: string;
  nx: number; ny: number; nz: number; ground: number;
  solid: Uint8Array;
  /** Where the minis land when they finish, and where the rescue team is. */
  rally: Vec;
  /** Where a Branca lands: outdoors, beside a way into the ground. */
  anchors: Vec[];
  /** Somebody to find, or a warm thing that is not a person. */
  warm: { pos: Vec; person: boolean }[];
  places: { name: string; box: [number, number, number, number]; floor: number; top: number }[];
}
export type Vec = [number, number, number];
export type SiteId = "district" | "mine";

class Builder {
  solid: Uint8Array; nx: number; ny: number; nz: number; r: Random;
  constructor(nx: number, ny: number, nz: number, r: Random) { this.nx = nx; this.ny = ny; this.nz = nz; this.r = r; this.solid = new Uint8Array(nx * ny * nz); }
  /** Fills a box. The last corner is not included. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: 0 | 1) {
    for (let z = Math.max(0, z0); z < Math.min(this.nz, z1); z++) for (let y = Math.max(0, y0); y < Math.min(this.ny, y1); y++) for (let x = Math.max(0, x0); x < Math.min(this.nx, x1); x++) this.solid[x + this.nx * (y + this.ny * z)] = v;
  }
  at(x: number, y: number, z: number) { return this.solid[x + this.nx * (y + this.ny * z)]; }
}

const FLOOR = 4;
/** Floors with a corridor in the middle, rooms at both sides, doors, windows (some of them open) and a stairwell. */
function building(b: Builder, x: number, y: number, w: number, d: number, floors: number, g: number) {
  const top = g + floors * FLOOR, mid = y + Math.floor(d / 2);
  b.box(x, y, g, x + w, y + d, top, 0);
  for (let f = 0; f < floors; f++) {
    const z = g + f * FLOOR;
    b.box(x, y, z, x + w, y + 1, z + FLOOR, 1); b.box(x, y + d - 1, z, x + w, y + d, z + FLOOR, 1);
    b.box(x, y, z, x + 1, y + d, z + FLOOR, 1); b.box(x + w - 1, y, z, x + w, y + d, z + FLOOR, 1);
    // Corridor, 3 m wide
    b.box(x + 1, mid - 2, z, x + w - 1, mid - 1, z + FLOOR, 1); b.box(x + 1, mid + 2, z, x + w - 1, mid + 3, z + FLOOR, 1);
    for (let rx = x + 1; rx < x + w - 4; rx += 7) for (const south of [true, false]) {
      const [y0, y1, wall] = south ? [y + 1, mid - 2, mid - 2] : [mid + 3, y + d - 1, mid + 2];
      if (rx > x + 1) b.box(rx - 1, y0, z, rx, y1, z + FLOOR, 1);
      const door = rx + 1 + Math.floor(b.r() * 3);
      if (b.r() < 0.88) b.box(door, wall, z, door + 2, wall + 1, z + 3, 0);
      if (b.r() < (f === 0 ? 0.2 : 0.3)) { const wx = rx + 2, wy = south ? y : y + d - 1; b.box(wx, wy, z + 1, wx + 2, wy + 1, z + 3, 0); }
      // Furniture
      if (b.r() < 0.6) { const fx = rx + Math.floor(b.r() * 4), fy = y0 + Math.floor(b.r() * Math.max(1, y1 - y0 - 2)); b.box(fx, fy, z, fx + 2, fy + 1, z + 1 + Math.floor(b.r() * 2), 1); }
    }
    b.box(x, y, z + FLOOR - 1, x + w, y + d, z + FLOOR, 1);
  }
  // Main doors, and stairs at one end of the corridor through every floor but the roof
  b.box(x, mid - 1, g, x + 1, mid + 2, g + 3, 0); b.box(x + w - 1, mid - 1, g, x + w, mid + 2, g + 3, 0);
  for (let f = 0; f < floors - 1; f++) b.box(x + w - 5, mid - 1, g + f * FLOOR + 3, x + w - 2, mid + 2, g + f * FLOOR + 4, 0);
}
/** Part of a building falls: what was above a slope becomes a heap with holes inside. */
function collapse(b: Builder, cx: number, cy: number, radius: number, g: number, height: number) {
  const holes = Array.from({ length: Math.round(radius * 2.2) }, () => [cx + (b.r() - 0.5) * radius * 1.8, cy + (b.r() - 0.5) * radius * 1.8, g + b.r() * height * 0.7, 1.3 + b.r() * 1.5]);
  for (let y = Math.floor(cy - radius); y <= cy + radius; y++) for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
    if (x < 1 || y < 1 || x >= b.nx - 1 || y >= b.ny - 1) continue;
    const far = Math.hypot(x - cx, y - cy) / radius; if (far > 1) continue;
    const h = height * (1 - far * far) * (0.75 + b.r() * 0.35);
    b.box(x, y, g, x + 1, y + 1, b.nz, 0);
    for (let z = g; z < g + h; z++) if (b.r() < 0.97 && !holes.some(([hx, hy, hz, hr]) => Math.hypot(x - hx, y - hy, (z - hz) * 1.3) < hr)) b.solid[x + b.nx * (y + b.ny * z)] = 1;
  }
}

/** Every free voxel that something the size of a mini can reach from a place. */
export function reach(w: Pick<World, "nx" | "ny" | "nz" | "solid">, from: Vec): Uint8Array {
  const { nx, ny, nz, solid } = w, seen = new Uint8Array(solid.length), queue = new Int32Array(solid.length), layer = nx * ny;
  let head = 0, tail = 0; const start = from[0] + nx * (from[1] + ny * from[2]); seen[start] = 1; queue[tail++] = start;
  const go = (j: number) => { if (!solid[j] && !seen[j]) { seen[j] = 1; queue[tail++] = j; } };
  while (head < tail) {
    const i = queue[head++], x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / layer);
    if (x > 0) go(i - 1); if (x < nx - 1) go(i + 1); if (y > 0) go(i - nx); if (y < ny - 1) go(i + nx); if (z > 0) go(i - layer); if (z < nz - 1) go(i + layer);
  }
  return seen;
}

/** People go only where a mini can reach, on a floor, away from each other. */
function warmPlaces(b: Builder, r: Random, rally: Vec, inside: (x: number, y: number, z: number) => boolean, people: number, others: number): World["warm"] {
  const ok = reach(b, rally), out: World["warm"] = [];
  for (let tries = 0; out.length < people + others && tries < 200000; tries++) {
    const x = 2 + Math.floor(r() * (b.nx - 4)), y = 2 + Math.floor(r() * (b.ny - 4)), z = 1 + Math.floor(r() * (b.nz - 2));
    if (!inside(x, y, z) || !ok[x + b.nx * (y + b.ny * z)] || !b.at(x, y, z - 1)) continue;
    if (out.some((o) => Math.hypot(o.pos[0] - x, o.pos[1] - y, (o.pos[2] - z) * 2) < 12)) continue;
    out.push({ pos: [x, y, z], person: out.length < people });
  }
  return out;
}

function district(seed: number): World {
  const r = random(seed), nx = 150, ny = 110, nz = 40, g = 14, b = new Builder(nx, ny, nz, r);
  b.box(0, 0, 0, nx, ny, g, 1);
  building(b, 18, 62, 44, 26, 5, g); building(b, 84, 66, 40, 22, 4, g); building(b, 26, 14, 36, 20, 3, g);
  // Hall of the station: one large room, with columns
  b.box(92, 14, g, 134, 40, g + 9, 1); b.box(93, 15, g, 133, 39, g + 8, 0);
  for (let x = 100; x < 132; x += 8) for (const y of [21, 32]) b.box(x, y, g, x + 1, y + 1, g + 8, 1);
  b.box(92, 25, g, 93, 30, g + 4, 0); b.box(110, 39, g, 114, 40, g + 4, 0); b.box(104, 26, g + 8, 108, 29, g + 9, 0);
  collapse(b, 58, 86, 15, g, 11); collapse(b, 88, 70, 11, g, 8); collapse(b, 30, 16, 9, g, 6);
  // Car park under the first building: two levels with columns, joined by a hole, and a ramp from the street
  for (const z of [9, 4]) { b.box(20, 58, z, 64, 88, z + 4, 0); for (let x = 27; x < 62; x += 8) for (let y = 65; y < 86; y += 8) b.box(x, y, z, x + 1, y + 1, z + 4, 1); }
  b.box(24, 80, 8, 28, 84, 9, 0);
  for (let i = 0; i < 12; i++) b.box(64 + i, 60, 9 + Math.floor(i / 2), 65 + i, 64, 9 + Math.floor(i / 2) + 5, 0);
  // Metro: from the lower level, a passage to a tunnel, and stairs up to the station
  b.box(64, 70, 4, 74, 73, 7, 0); b.box(74, 6, 3, 80, 104, 8, 0); b.box(80, 26, 4, 98, 30, 7, 0);
  for (let i = 0; i < 12; i++) b.box(98 + i, 26, 4 + i, 99 + i, 30, 8 + i, 0);
  const rally: Vec = [76, 48, g];
  const warm = warmPlaces(b, r, rally, (x, y, z) => z < g || (z < g + 18 && [[18, 62, 44, 26], [84, 66, 40, 22], [26, 14, 36, 20], [92, 14, 42, 26]].some(([bx, by, w, d]) => x > bx && y > by && x < bx + w - 1 && y < by + d - 1)), 9, 3);
  return { id: "district", name: "Collapsed district", brief: "Three buildings, a station, a car park and a metro tunnel after an earthquake", nx, ny, nz, ground: g, solid: b.solid, rally, anchors: [[80, 60, g], [88, 27, g]], warm,
    places: [{ name: "Block A", box: [18, 62, 62, 88], floor: g, top: g + 20 }, { name: "Block B", box: [84, 66, 124, 88], floor: g, top: g + 16 }, { name: "School", box: [26, 14, 62, 34], floor: g, top: g + 12 }, { name: "Station", box: [92, 14, 134, 40], floor: g, top: g + 9 }, { name: "Car park", box: [20, 58, 76, 88], floor: 4, top: 13 }, { name: "Metro tunnel", box: [64, 6, 110, 104], floor: 3, top: 8 }] };
}

function mine(seed: number): World {
  const r = random(seed), nx = 180, ny = 100, nz = 40, g = 26, b = new Builder(nx, ny, nz, r);
  b.box(0, 0, 0, nx, ny, g, 1);
  building(b, 20, 34, 30, 20, 2, g);
  // A shaft, and an inclined way in at the other side
  b.box(66, 44, 3, 71, 49, g, 0);
  /** A gallery with rough walls, from point to point. */
  const gallery = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 1.5);
    for (let i = 0; i <= n; i++) { const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t), z = Math.round(z0 + (z1 - z0) * t); b.box(x - 1, y - 1, z, x + 2, y + 2, z + 3, 0); if (r() < 0.3) b.box(x - 2, y - 2, z, x + 2, y + 2, z + 3 + (r() < 0.3 ? 1 : 0), 0); }
  };
  gallery(128, 84, g, 104, 70, 15); gallery(104, 70, 15, 68, 46, 15);
  for (const z of [15, 4]) {
    gallery(68, 46, z, 170, 46, z); gallery(68, 46, z, 8, 60, z);
    for (const [x, len] of [[88, 34], [112, -36], [134, 30], [154, -34], [40, 30], [24, -36]] as const) { gallery(x, 46 + (x < 68 ? 6 : 0), z, x + (z > 9 ? 6 : -5), 46 + len, z); if (r() < 0.7) gallery(x, 46 + len, z, x + (r() < 0.5 ? -14 : 14), 46 + len + (len > 0 ? 6 : -6), z); }
    // A chamber, and falls of rock that leave a narrow way
    b.box(140, 40, z, 156, 53, z + 5, 0); for (let x = 143; x < 156; x += 6) b.box(x, 46, z, x + 1, 47, z + 5, 1);
    for (const x of [98, 124, 50]) for (let i = 0; i < 26; i++) { const fx = x + Math.floor(r() * 3), fy = 44 + Math.floor(r() * 5) + (x < 68 ? 3 : 0); b.box(fx, fy, z, fx + 1, fy + 1, z + 1 + Math.floor(r() * 2), 1); }
  }
  const rally: Vec = [92, 60, g];
  return { id: "mine", name: "Mine", brief: "Two levels of galleries under rock, where radio does not go through", nx, ny, nz, ground: g, solid: b.solid, rally, anchors: [[74, 50, g], [131, 88, g]],
    warm: warmPlaces(b, r, rally, (_x, _y, z) => z < g - 2, 6, 2),
    places: [{ name: "Works", box: [20, 34, 50, 54], floor: g, top: g + 8 }, { name: "Upper level", box: [6, 6, 174, 94], floor: 15, top: 20 }, { name: "Lower level", box: [6, 6, 174, 94], floor: 4, top: 9 }] };
}
export const SITES: { id: SiteId; name: string; brief: string }[] = [
  { id: "district", name: "Collapsed district", brief: "Buildings, a car park and a metro tunnel" },
  { id: "mine", name: "Mine", brief: "Galleries under rock, no radio" },
];
export const makeWorld = (id: SiteId, seed = 7): World => (id === "mine" ? mine(seed) : district(seed));
