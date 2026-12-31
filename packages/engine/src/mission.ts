import FLEET from "../../../spec/fleet.json" with { type: "json" };
import { random, type Random } from "./random.ts";
import { makeWorld, reach, type SiteId, type Vec, type World } from "./world.ts";

export type Mini = (typeof FLEET)["minis"][number];
export const MINIS: Mini[] = FLEET.minis;
export const CARRIERS = FLEET.carriers;
export type State = "cell" | "falling" | "exploring" | "carrying" | "posting" | "post" | "returning" | "home" | "down";
export type Phase = "ready" | "survey" | "release" | "search" | "return" | "recovery" | "done";
/** After the last mini: the Duc lands, its empty cassette goes out, a charged one goes in, and it takes off. `u` is how much of the step is done. */
export interface Recovery { step: "landing" | "out" | "in" | "takeoff"; u: number; packed: number; toPack: number; change: boolean }
export interface Drone {
  id: number; code: string; name: string; model: Mini; state: State;
  p: Vec; v: Vec; battery: number; released: number;
  /** What this mini knows. It is joined with the map of all when there is a link. */
  map: Uint8Array | null; pending: number[]; looks: number[]; seen: { warm: number; confidence: number }[];
  linked: boolean; hops: number; via: number; heard: number; heardAt: Vec;
  path: number[]; goal: number; claim: number; thinkAt: number; tries: number; waited: number; flown: number; homeFlown: number; homeDist: number;
  branca: number; fibre: number; fibreOk: boolean; line: Vec[]; careful: number; voxels: number; spin: number; packed: boolean;
}
export interface Branca { id: number; p: Vec; state: "aboard" | "falling" | "down"; docked: number[]; next: number }
export interface Find { id: number; warm: number; pos: Vec; confidence: number; by: number; at: number; seenBy: number[]; verdict: "open" | "person" | "nothing"; place: string }
export interface Event { t: number; tone: "info" | "ok" | "warn" | "bad"; text: string }
export interface Options { site?: SiteId; seed?: number; fibre?: boolean; relays?: boolean }

const FREE = 1, SOLID = 2, BLOCK = 5;
/** Radio inside the mesh. A wall of one metre costs as much as WALL metres of air. ASSUMED: to be measured. */
export const RADIO = { wall: 9, mini: 45, relay: 75, branca: 70, carrier: 170 };
/** Seconds that a mini with radio goes on without a link, before it carries its map back. */
const ALONE = 45;
/** Fewer unknown faces than this in a block are not worth a visit. */
const WORTH = 5;
/** Seconds that the team needs, with two people. ASSUMED: to be measured. */
const TEAM = { fold: 3, out: 20, in: 25 };
const RESERVE = 75, POST_POWER = 0.08, GAP = 1;
const MIX = ["XS", "XS", "XT", "XS", "XL", "XS", "XS", "XR", "XT"];

export class Mission {
  world: World; t = 0; phase: Phase = "ready"; options: Required<Options>;
  drones: Drone[] = []; brancas: Branca[]; finds: Find[] = []; events: Event[] = [];
  /** The map of all: 0 unknown, 1 free, 2 solid. */
  team: Uint8Array; fresh: number[] = [];
  carrier = { p: [-400, 0, 0] as Vec, heading: 0, bank: 0, on: false, gone: false, passes: 0 };
  recovery: Recovery | null = null; backAt = 0; runway: { from: Vec; to: Vec; stop: Vec };
  known = 0; total = 0; levels: { z: number; known: number; total: number }[] = [];
  history: { t: number; coverage: number; linked: number; air: number }[] = [];
  jammed = false; closest = Infinity; thinking = 0; top: number;
  private surface: Uint8Array; private r: Random; private dirs: Vec[] = []; private route: { p: Vec; s: number }[] = []; private down: { p: Vec; s: number }[] = []; private ran = 0; private pace = 0; private packAt = 0; private release: number[] = [];
  private stamp: Int32Array; private from: Int32Array; private dist: Int32Array; private queue: Int32Array; private mark = 0; private swept: Uint8Array; private seen = 0;
  private linkAt = 0; private noteAt = 0; private dropAt = 0; private halted = false; private homeField: Int32Array; private homeNext = 0; private spots = new Map<number, { i: number; gain: number }>(); private blind = new Map<number, { i: number; gain: number }>(); private spotsAt = 0; private barred = new Map<number, number>(); private edge: Uint8Array;
  /** Places near enough of a camera to see a person, and the height of the roof over each column. */
  looked: Uint8Array; private sky: Int16Array; private rim: Uint8Array;

  constructor(o: Options = {}) {
    this.options = { site: "district", seed: 7, fibre: true, relays: true, ...o };
    const w = (this.world = makeWorld(this.options.site, this.options.seed)), n = w.solid.length;
    this.r = random(this.options.seed * 7919 + 1); this.team = new Uint8Array(n); this.surface = new Uint8Array(n); this.swept = new Uint8Array(w.nx * w.ny);
    this.stamp = new Int32Array(n); this.from = new Int32Array(n); this.dist = new Int32Array(n); this.queue = new Int32Array(n); this.homeField = new Int32Array(n);
    this.top = Math.min(w.nz - 1, Math.max(...w.places.map((p) => p.top)) + 5);
    const ok = reach(w, w.rally), layer = w.nx * w.ny, ry = w.ny / 2 - 95, cx = w.nx / 2; this.runway = { from: [cx - 60, ry, w.ground], to: [cx + 140, ry, w.ground], stop: [cx - 40 + CARRIERS[0].landing_m, ry, w.ground] };
    // Unknown neighbours of each voxel in the map of all, kept up to date; and the voxels at the limits, which need care
    this.looked = new Uint8Array(n); this.sky = new Int16Array(layer); this.edge = new Uint8Array(n); this.rim = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const x = i % w.nx, y = Math.floor(i / w.nx) % w.ny, z = Math.floor(i / layer); if (!x || !y || !z || x === w.nx - 1 || y === w.ny - 1 || z >= this.top) this.rim[i] = 1; this.edge[i] = this.rim[i] ? this.unknownAround(this.team, i) : 6; }
    for (let z = 0; z < w.nz; z += 4) this.levels.push({ z: z - w.ground, known: 0, total: 0 });
    for (let i = 0; i < n; i++) if (w.solid[i] && this.around(i).some((j) => ok[j])) { this.surface[i] = 1; this.total++; this.levels[Math.floor(Math.floor(i / layer) / 4)].total++; }
    for (let i = 0; i < 640; i++) { const z = 1 - (2 * (i + 0.5)) / 640, q = Math.sqrt(1 - z * z), a = i * 2.399963; this.dirs.push([q * Math.cos(a), q * Math.sin(a), z]); }
    this.brancas = w.anchors.map((_, id) => ({ id, p: [0, 0, 0], state: "aboard", docked: [], next: 0 }));
    const count: Record<string, number> = {};
    const add = (code: string, branca = -1) => {
      const model = MINIS.find((m) => m.code === code)!, k = (count[code] = (count[code] ?? 0) + 1), id = this.drones.length;
      this.drones.push({ id, code, name: `${model.name.replace("Xot ", "")} ${k}`, model, state: "cell", p: [0, 0, 0], v: [0, 0, 0], battery: 1, released: 0, map: null, pending: [], looks: [], seen: [], linked: false, hops: 0, via: -1, heard: 0, heardAt: [0, 0, 0], path: [], goal: -1, claim: -1, thinkAt: 0, tries: 0, waited: 0, flown: 0, homeFlown: 0, homeDist: 0, branca, fibre: 0, fibreOk: !!model.fibre_m, line: [], careful: 0, voxels: 0, spin: id * 37, packed: false });
      return id;
    };
    for (let i = 0; i < CARRIERS[0].cells; i++) { const c = MIX[i % MIX.length]; add(c === "XR" && !this.options.relays ? "XS" : c); }
    for (const b of this.brancas) for (const c of ["F3", "F10"]) b.docked.push(add(this.options.fibre ? c : "XS", b.id));
    this.plotRoute();
  }

  /* ---------- Orders of a person ---------- */
  start() { if (this.phase !== "ready") return; this.phase = "survey"; this.say("info", "Duc 40 on approach, with 40 minis on board"); }
  recall() { this.halted = true; for (const d of this.drones) this.bringHome(d); if (!["done", "ready", "recovery"].includes(this.phase)) { this.phase = "return"; this.say("warn", "Return all: every mini goes to the meeting point"); } }
  recallOne(id: number) { const d = this.drones[id]; if (d && ["exploring", "carrying", "posting", "post"].includes(d.state)) { this.bringHome(d); this.say("info", `${d.name} goes back to the meeting point`); } }
  cutFibre(id?: number) {
    const d = id === undefined ? this.drones.filter((x) => x.fibreOk && x.branca >= 0 && x.fibre > 10 && !["home", "down", "cell"].includes(x.state)).sort((a, b) => b.fibre - a.fibre)[0] : this.drones[id];
    if (!d?.fibreOk || !d.fibre) return false;
    d.fibreOk = false; this.say("warn", `The fibre of ${d.name} is cut at ${Math.round(d.fibre)} m. It goes on by radio`); return true;
  }
  jam(on: boolean) { this.jammed = on; this.linkAt = 0; this.say(on ? "bad" : "ok", on ? "Strong interference: radio reaches a third as far" : "The interference is over"); }
  lose(n: number) {
    const up = this.drones.filter((d) => d.state === "exploring" && d.model.link === "radio");
    for (let i = 0; i < n && up.length; i++) { const d = up.splice(Math.floor(this.r() * up.length), 1)[0]; this.putDown(d, `${d.name} is down. The others share its work`, "bad"); }
  }
  /** An aftershock closes ways that were open. What the minis knew is no longer true, and they must find out. */
  aftershock() {
    const w = this.world, layer = w.nx * w.ny, inside: number[] = [];
    for (let i = layer * 2; i < w.ground * layer + layer * 12; i++) if (!w.solid[i] && w.solid[i - layer] && this.team[i] === FREE && this.roofed(i)) inside.push(i);
    for (let k = 0; k < 9 && inside.length; k++) {
      const c = inside[Math.floor(this.r() * inside.length)], [cx, cy, cz] = this.xyz(c);
      if (w.warm.some((h) => Math.hypot(h.pos[0] - cx, h.pos[1] - cy) < 5) || this.drones.some((d) => Math.hypot(d.p[0] - cx, d.p[1] - cy, d.p[2] - cz) < 4) || this.brancas.some((b) => Math.hypot(b.p[0] - cx, b.p[1] - cy) < 6)) continue;
      for (let z = 0; z < 4; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y, z) < 2.7 && this.r() < 0.9) { const i = this.index(cx + x, cy + y, cz + z); if (i >= 0) w.solid[i] = 1; }
    }
    for (const d of this.drones) if (d.state === "exploring" || d.state === "returning") d.thinkAt = 0;
    this.say("bad", "Aftershock: some ways are closed. The minis look for others");
  }
  decide(id: number, verdict: Find["verdict"]) { const f = this.finds.find((x) => x.id === id); if (f) { f.verdict = verdict; this.say(verdict === "person" ? "ok" : "info", verdict === "person" ? `Person confirmed in ${f.place}` : verdict === "nothing" ? `Not a person, in ${f.place}` : `Open again, in ${f.place}`); } }
  /** The way in for the rescue team, over the map that is known. */
  way(id: number): Vec[] {
    const f = this.finds.find((x) => x.id === id); if (!f) return [];
    const goal = this.index(...f.pos), path = this.route2(this.team, this.index(...this.world.rally), goal);
    return path.map((i) => this.xyz(i));
  }

  /* ---------- Time ---------- */
  step(dt = 0.2) {
    if (this.phase === "ready" || this.phase === "done") return;
    this.t += dt; this.fly(dt);
    for (const b of this.brancas) this.moveBranca(b, dt);
    for (const d of this.drones) this.move(d, dt);
    if (this.t >= this.linkAt) { this.linkAt = this.t + 1; this.links(); }
    if (this.t >= this.homeNext && this.team[this.index(...this.world.rally)]) { this.homeNext = this.t + 6; const f = this.homeField; this.flood(this.team, this.index(...this.world.rally), (i, e) => { f[i] = e; return false; }); }
    if (this.t >= this.noteAt && this.phase !== "recovery") { this.noteAt = this.t + 5; this.history.push({ t: Math.round(this.t), coverage: this.coverage, linked: this.count((d) => d.linked && this.isUp(d)), air: this.count((d) => this.isUp(d)) }); }
    const out = this.count((d) => d.state !== "cell"), working = this.count((d) => ["cell", "falling", "exploring", "carrying", "posting"].includes(d.state));
    if (this.phase === "survey" && out) this.phase = "release";
    if (this.phase === "release" && out === this.drones.length) { this.phase = "search"; this.say("info", "Every mini is out. Duc 40 circles above and carries the radio"); }
    if (this.phase === "search" && !working) { this.phase = "return"; this.say("info", "Nothing new to reach. The posts come back too"); }
    if (this.phase === "return") {
      if (this.halted || !working) for (const d of this.drones) if (d.state === "post") this.bringHome(d);
      if (!this.drones.some((d) => !["home", "down", "cell"].includes(d.state))) { this.phase = "recovery"; this.backAt = this.t; this.links(); this.history.push({ t: Math.round(this.t), coverage: this.coverage, linked: 0, air: 0 }); this.say("ok", `${this.count((d) => d.state === "down") ? "Every mini that can fly is back" : "Every mini is back"}: ${Math.round(this.coverage * 100)} % of what can be reached is on the map`); this.comeDown(); }
    }
  }
  get coverage() { return this.known / this.total; }
  isUp(d: Drone) { return !["cell", "home", "down"].includes(d.state); }
  count(f: (d: Drone) => boolean) { let n = 0; for (const d of this.drones) if (f(d)) n++; return n; }
  say(tone: Event["tone"], text: string) { this.events.push({ t: this.t, tone, text }); }

  /* ---------- Grid ---------- */
  index(x: number, y: number, z: number) { const { nx, ny, nz } = this.world; x = Math.round(x); y = Math.round(y); z = Math.round(z); return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : x + nx * (y + ny * z); }
  xyz(i: number): Vec { const { nx, ny } = this.world; return [i % nx, Math.floor(i / nx) % ny, Math.floor(i / (nx * ny))]; }
  private around(i: number) {
    const { nx, ny, nz } = this.world, l = nx * ny, x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / l), out: number[] = [];
    if (x > 0) out.push(i - 1); if (x < nx - 1) out.push(i + 1); if (y > 0) out.push(i - nx); if (y < ny - 1) out.push(i + nx); if (z > 0) out.push(i - l); if (z < nz - 1) out.push(i + l); return out;
  }
  private roofed(i: number) { const l = this.world.nx * this.world.ny; for (let j = i + l; j < this.world.solid.length; j += l) if (this.world.solid[j]) return true; return false; }
  placeOf(p: Vec) { return this.world.places.find(({ box, floor, top }) => p[0] >= box[0] && p[1] >= box[1] && p[0] < box[2] && p[1] < box[3] && p[2] >= floor && p[2] <= top)?.name ?? (p[2] < this.world.ground ? "Underground" : "Outdoors"); }

  /* ---------- Carrier ---------- */
  private plotRoute() {
    const { nx, ny, ground } = this.world, z = ground + 90, pts: Vec[] = [[-420, ny * 0.25, z]], lines = [0.25, 0.75, 0.4, 0.6, 0.25];
    lines.forEach((k, n) => {
      const y = ny * k, a = n % 2 ? nx + 40 : -40, b = n % 2 ? -40 : nx + 40, dir = Math.sign(b - a);
      for (let i = 0; i <= 20; i++) pts.push([a + ((b - a) * i) / 20, y, z]);
      const next = lines[n + 1], y1 = next === undefined ? ny / 2 + 150 : ny * next;
      // A wide turn, outside of the site
      if (next !== undefined) for (let i = 1; i < 24; i++) { const u = i / 24, m = 1 - u, side = n % 2 ? -1 : 1, bulge = 130; pts.push([b + 3 * m * u * dir * 150, m ** 3 * y + 3 * m * m * u * (y + side * -bulge) + 3 * m * u * u * (y1 + side * bulge) + u ** 3 * y1, z]); }
    });
    const last = pts.at(-1)!, cx = nx / 2, cy = ny / 2, R = 120, a0 = Math.atan2(last[1] - cy, last[0] - cx), far = Math.hypot(last[0] - cx, last[1] - cy);
    for (let i = 1; i <= 24 * 90; i++) { const a = a0 + (i / 24) * Math.PI * 2, q = Math.min(1, i / 14), rr = far * (1 - q) + R * q; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a), z]); }
    let s = 0; this.route = pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return { p, s }; });
    this.carrier.p = [...pts[0]];
    // The minis leave only over the site, once it has been seen from above. The cells go one by one.
    this.release = this.drones.filter((d) => d.branca < 0).map((d) => d.id);
  }
  private along(s: number, route = this.route): Vec { let a = 0, b = route.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (route[m].s <= s) a = m; else b = m; } const A = route[a], B = route[b], u = Math.max(0, Math.min(1, (s - A.s) / (B.s - A.s || 1))); return [A.p[0] + (B.p[0] - A.p[0]) * u, A.p[1] + (B.p[1] - A.p[1]) * u, A.p[2] + (B.p[2] - A.p[2]) * u]; }
  private pose(p: Vec, q: Vec, speed: number, dt: number) { const c = this.carrier, h = Math.atan2(q[1] - p[1], q[0] - p[0]), turn = Math.atan2(Math.sin(h - c.heading), Math.cos(h - c.heading)); c.p = p; c.heading = h; c.bank += (Math.max(-0.7, Math.min(0.7, Math.atan((speed * turn) / dt / 9.81))) - c.bank) * Math.min(1, dt * 1.5); }
  private fly(dt: number) {
    const c = this.carrier, speed = CARRIERS[0].release_ms, { nx, ny } = this.world;
    if (this.recovery) return this.recover(dt);
    const s = this.t * speed, p = this.along(s), q = this.along(s + 4), h = Math.atan2(q[1] - p[1], q[0] - p[0]), turn = Math.atan2(Math.sin(h - c.heading), Math.cos(h - c.heading));
    void turn; this.pose(p, q, speed, dt);
    const over = p[0] > 4 && p[0] < nx - 4 && p[1] > 0 && p[1] < ny;
    if (p[0] > -60 && !c.on) { c.on = true; this.say("info", "Duc 40 over the site: streets and roofs first, with its own lidar"); }
    if (c.on && this.carrier.passes < 4000) {
      this.carrier.passes++;
      for (let x = Math.max(0, Math.round(p[0]) - 6); x < Math.min(nx, Math.round(p[0]) + 7); x++) for (let y = Math.max(0, Math.round(p[1]) - 60); y < Math.min(ny, Math.round(p[1]) + 60); y++) {
        const k = x + nx * y; if (this.swept[k]) continue; this.swept[k] = 1; this.seen++;
        for (let z = this.top; z >= 0; z--) { const i = k + nx * ny * z; if (this.world.solid[i]) { this.learn(i, SOLID); this.sky[k] = z; break; } this.learn(i, FREE); }
      }
    }
    // Brancas on the second pass, minis from the third on
    for (const b of this.brancas) if (b.state === "aboard" && !this.halted && over && this.seen === this.swept.length ) { const a = this.world.anchors[b.id]; if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 45) { b.state = "falling"; b.p = [...p]; this.say("info", `Branca ${b.id + 1} released, with ${b.docked.length} minis on it`); } }
    if (over && !this.halted && this.release.length && this.t >= this.dropAt && this.seen === this.swept.length) {
      const d = this.drones[this.release.shift()!]; this.dropAt = this.t + 0.5; d.state = "falling"; d.released = this.t; d.p = [p[0], p[1], p[2] - 1]; d.v = [Math.cos(h) * speed, Math.sin(h) * speed, -3];
      if (this.release.length === CARRIERS[0].cells - 1) this.say("info", "First cell open. One mini every half second");
    }
  }
  /** The way down: one last turn around the site, lower and lower, and straight on to the runway. */
  private comeDown() {
    const { nx, ny, ground } = this.world, c = this.carrier, cx = nx / 2, cy = ny / 2, a1 = Math.atan2(c.p[1] - cy, c.p[0] - cx) + 0.7, all = Math.PI * 2, soft = (u: number) => u * u * (3 - 2 * u), pts: Vec[] = [];
    let turn = (((-Math.PI / 2 - a1) % all) + all) % all; if (turn < 5.2) turn += all;
    const from = [cx + 120 * Math.cos(a1), cy + 120 * Math.sin(a1)], far = Math.hypot(from[0] - c.p[0], from[1] - c.p[1]) * 1.2, t0 = [Math.cos(c.heading) * far, Math.sin(c.heading) * far], t1 = [-Math.sin(a1) * far, Math.cos(a1) * far];
    for (let i = 0; i < 24; i++) { const u = i / 24, k = u ** 3, q = u * u, at = (n: 0 | 1) => (2 * k - 3 * q + 1) * c.p[n] + (k - 2 * q + u) * t0[n] + (3 * q - 2 * k) * from[n] + (k - q) * t1[n]; pts.push([at(0), at(1), 0]); }
    for (let i = 0; i <= 120; i++) { const u = i / 120, a = a1 + turn * u, R = 120 - 25 * soft(u); pts.push([cx - 90 * soft(u) + R * Math.cos(a), cy + R * Math.sin(a), 0]); }
    const { stop } = this.runway; pts.push([cx - 40, stop[1], 0], [...stop]);
    let s = 0; this.down = pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return { p, s }; });
    const touch = this.down.at(-2)!.s, high = c.p[2] - ground; for (const x of this.down) x.p[2] = ground + high * Math.max(0, 1 - x.s / touch);
    const radio = this.drones.filter((d) => d.state === "home" && d.model.link === "radio").length, change = this.count((d) => d.state !== "cell") > 0;
    this.recovery = { step: "landing", u: 0, packed: 0, toPack: radio, change }; this.ran = 0; this.packAt = this.t + 4; this.say("info", radio ? "Duc 40 comes down to land. The team folds the minis into a cassette" : "Duc 40 comes down to land");
  }
  private recover(dt: number) {
    const r = this.recovery!, C = CARRIERS[0], { stop } = this.runway;
    if (r.packed < r.toPack && this.t >= this.packAt) { this.packAt = this.t + TEAM.fold; this.drones.find((d) => d.state === "home" && !d.packed && d.model.link === "radio")!.packed = true; if (++r.packed === r.toPack) this.say("ok", `${r.packed} minis are in their cassette. It charges them for the next flight`); }
    if (r.step === "landing") {
      const all = this.down.at(-1)!.s, left = all - this.ran, v = Math.min(C.release_ms, Math.sqrt((C.release_ms ** 2 / C.landing_m) * Math.max(0, left)));
      this.ran = Math.min(all, this.ran + Math.max(0.4, v) * dt); r.u = this.ran / all; if (this.ran < all - 0.5) return this.pose(this.along(this.ran, this.down), this.along(Math.min(all, this.ran + 4), this.down), v, dt);
      this.carrier.p = [...stop]; this.carrier.heading = 0; this.carrier.bank = 0; if (!r.change) return this.finish("Mission complete. Duc 40 is on the ground, with its minis on board");
      r.step = "out"; r.u = 0; this.say("info", "Duc 40 is on the ground. The used cassette comes out"); return;
    }
    if (r.step === "out") { r.u += dt / TEAM.out; if (r.u >= 1) { r.step = "in"; r.u = 0; this.say("info", `A cassette with ${C.cells} charged minis goes in`); } return; }
    if (r.step === "in") { r.u += dt / TEAM.in; if (r.u >= 1) { r.step = "takeoff"; r.u = 0; this.ran = 0; this.pace = 0; this.say("ok", "The cassette is in. Duc 40 takes off again"); } return; }
    this.pace = Math.min(C.release_ms, this.pace + (C.release_ms ** 2 / 2 / C.takeoff_m) * dt); this.ran += this.pace * dt; r.u = Math.min(1, this.ran / 420);
    const at = (s: number): Vec => [stop[0] + s, stop[1], stop[2] + Math.max(0, s - C.takeoff_m) * 0.15]; this.pose(at(this.ran), at(this.ran + 4), this.pace, dt);
    if (r.u === 1 && r.packed === r.toPack) this.finish(`Mission complete. Duc 40 is ready for the next site, with ${C.cells} minis on board`);
  }
  private finish(text: string) { if (this.recovery!.change) this.carrier.gone = true; this.phase = "done"; this.say("ok", text); }
  private moveBranca(b: Branca, dt: number) {
    const a = this.world.anchors[b.id];
    if (b.state === "falling") {
      const down = 7 * dt, left = b.p[2] - a[2]; b.p = [b.p[0] + (a[0] - b.p[0]) * Math.min(1, dt * 0.5), b.p[1] + (a[1] - b.p[1]) * Math.min(1, dt * 0.5), Math.max(a[2], b.p[2] - down)];
      if (left <= down) { b.p = [...a]; b.state = "down"; b.next = this.t + 3; this.say("ok", `Branca ${b.id + 1} is down. It holds the end of the fibres`); }
    } else if (b.state === "down" && !this.halted && b.docked.length && this.t >= b.next && !this.near(this.drones[b.docked[0]], [a[0], a[1], a[2] + 1])) {
      const d = this.drones[b.docked.shift()!]; b.next = this.t + 6; d.p = [a[0], a[1], a[2] + 1]; d.released = this.t; d.line = [[...a]]; this.begin(d);
    }
  }

  /* ---------- Map ---------- */
  /** Something new for the map of all. */
  private learn(i: number, v: number) {
    const old = this.team[i]; if (old === v) return; this.team[i] = v;
    if (!old) for (const j of this.around(i)) if (this.edge[j]) this.edge[j]--;
    if (v === SOLID) { this.fresh.push(i); if (this.surface[i]) { this.known++; this.levels[Math.floor(Math.floor(i / (this.world.nx * this.world.ny)) / 4)].known++; } }
  }
  private own(d: Drone, i: number, v: number) { if (d.map![i] !== v) { d.map![i] = v; d.pending.push(i); d.voxels++; } }
  private sense(d: Drone) {
    const { rays, range, person } = d.model.sense, { solid, nx, ny, nz } = this.world, layer = nx * ny, [px, py, pz] = d.p;
    this.own(d, this.index(px, py, pz), FREE);
    for (let k = 0; k < rays; k++) {
      const [dx, dy, dz] = this.dirs[(d.spin = (d.spin + 233) % 640)];
      let x = Math.round(px), y = Math.round(py), z = Math.round(pz);
      const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz), ax = Math.abs(1 / dx), ay = Math.abs(1 / dy), az = Math.abs(1 / dz);
      let tx = (0.5 + sx * (x - px)) * ax, ty = (0.5 + sy * (y - py)) * ay, tz = (0.5 + sz * (z - pz)) * az;
      for (;;) {
        let far: number;
        if (tx < ty && tx < tz) { x += sx; far = tx; tx += ax; } else if (ty < tz) { y += sy; far = ty; ty += ay; } else { z += sz; far = tz; tz += az; }
        if (far > range || x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) break;
        const i = x + nx * y + layer * z; if (solid[i]) { this.own(d, i, SOLID); break; } this.own(d, i, FREE); if (far <= person && !this.looked[i]) d.looks.push(i);
      }
    }
    this.world.warm.forEach((h, n) => {
      if (Math.hypot(h.pos[0] - px, h.pos[1] - py, h.pos[2] - pz) > person || d.seen.some((s) => s.warm === n) || !this.clear(this.world.solid, 1, d.p, h.pos)) return;
      const f = this.finds.find((x) => x.warm === n); if (f?.seenBy.includes(d.id)) return;
      const hot = d.code === "XT", q = this.r(); d.seen.push({ warm: n, confidence: h.person ? (hot ? 0.84 + q * 0.12 : 0.55 + q * 0.18) : hot ? 0.22 + q * 0.16 : 0.45 + q * 0.12 });
    });
  }
  /** Nothing of this kind between two points. */
  private clear(map: Uint8Array, bad: number, a: Vec, b: Vec) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 3);
    for (let i = 1; i <= n; i++) { const u = i / n, j = this.index(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); if (j < 0 || map[j] === bad) return false; }
    return true;
  }
  private share(d: Drone) {
    const m = d.map!; for (const i of d.pending) this.learn(i, m[i]); d.pending.length = 0; m.set(this.team); for (const i of d.looks) this.looked[i] = 1; d.looks.length = 0;
    for (const s of d.seen) {
      const h = this.world.warm[s.warm]; let f = this.finds.find((x) => x.warm === s.warm);
      if (!f) { f = { id: this.finds.length + 1, warm: s.warm, pos: [...h.pos], confidence: s.confidence, by: d.id, at: this.t, seenBy: [d.id], verdict: "open", place: this.placeOf(h.pos) }; this.finds.push(f); this.say("warn", `Possible person in ${f.place}, seen by ${d.name}`); }
      else if (!f.seenBy.includes(d.id)) { f.seenBy.push(d.id); f.confidence = d.code === "XT" ? s.confidence : Math.max(f.confidence, s.confidence * 0.95); }
    }
    d.seen.length = 0;
  }

  /* ---------- Radio and fibre ---------- */
  private links() {
    type Node = { p: Vec; range: number; d?: Drone; root: boolean; b?: number };
    const k = this.jammed ? 0.33 : 1, nodes: Node[] = [];
    if (this.carrier.on && !this.carrier.gone) nodes.push({ p: this.carrier.p, range: RADIO.carrier * k, root: true });
    for (const b of this.brancas) if (b.state === "down") nodes.push({ p: b.p, range: RADIO.branca * k, root: true, b: b.id });
    for (const d of this.drones) { if (d.map && d.state !== "falling" && d.state !== "home") nodes.push({ p: d.p, range: (d.code === "XR" ? RADIO.relay : RADIO.mini) * k, d, root: false }); }
    const was = this.drones.map((d) => d.linked); for (const d of this.drones) { d.linked = false; d.via = -1; d.hops = 0; }
    let edge = nodes.filter((n) => n.root); const left = new Set(nodes.filter((n) => n.d));
    for (let hop = 1; edge.length && left.size; hop++) {
      const next: Node[] = [];
      for (const n of left) for (const e of edge) {
        const fibre = n.d!.fibreOk && n.d!.fibre > 0 && e.b === n.d!.branca && e.b !== undefined;
        if (!fibre && !this.hears(e.p, n.p, Math.max(e.range, n.range))) continue;
        const d = n.d!; d.linked = true; d.hops = hop; d.via = e.d ? e.d.id : e.b !== undefined ? -2 - e.b : -100; next.push(n); break;
      }
      for (const n of next) left.delete(n); edge = next;
    }
    for (const d of this.drones) if (d.map) {
      if (d.linked) { if (d.state !== "home") this.share(d); d.heard = this.t; d.heardAt = [...d.p]; if (d.state === "carrying") { d.state = "exploring"; d.path = []; d.thinkAt = this.t; } }
      else if (was[d.id] && d.state === "home") d.linked = false;
    }
  }
  private hears(a: Vec, b: Vec, range: number) {
    const far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (far > range) return false;
    let cost = far; const n = Math.ceil(far);
    for (let i = 1; i < n; i++) { const u = i / n, j = this.index(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); if (j >= 0 && this.world.solid[j] && (cost += RADIO.wall) > range) return false; }
    return true;
  }

  /* ---------- Thinking ---------- */
  /** Breadth first over what is known to be free. `see` says stop with true. */
  private flood(map: Uint8Array, start: number, see: (i: number, dist: number) => boolean) {
    const { nx, ny } = this.world, layer = nx * ny, { stamp, from, dist, queue, rim } = this, m = ++this.mark, roof = layer * (this.top + 1);
    let head = 0, tail = 0; stamp[start] = m; from[start] = -1; dist[start] = 0; queue[tail++] = start;
    while (head < tail) {
      const i = queue[head++], e = dist[i] + 1; if (see(i, e - 1)) return i;
      if (rim[i]) { for (const j of this.around(i)) if (stamp[j] !== m && map[j] === FREE && j < roof) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; } continue; }
      let j = i - 1; if (stamp[j] !== m && map[j] === FREE) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; }
      j = i + 1; if (stamp[j] !== m && map[j] === FREE) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; }
      j = i - nx; if (stamp[j] !== m && map[j] === FREE) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; }
      j = i + nx; if (stamp[j] !== m && map[j] === FREE) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; }
      j = i - layer; if (stamp[j] !== m && map[j] === FREE) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; }
      j = i + layer; if (stamp[j] !== m && map[j] === FREE) { stamp[j] = m; from[j] = i; dist[j] = e; queue[tail++] = j; }
    }
    return -1;
  }
  private back(i: number) { const p: number[] = []; for (; i >= 0; i = this.from[i]) p.push(i); return p.reverse(); }
  /** A short way between two voxels: A* that leans towards the goal (weight 2), with one stack for each cost. It may be a little longer than the shortest, and is many times quicker in open air. */
  private route2(map: Uint8Array, start: number, goal: number): number[] {
    // From the goal to the start: a goal in a closed hollow is then found out at once
    const a = goal, b = start; if (a < 0 || b < 0 || map[a] !== FREE) return []; const { stamp, from, dist, rim } = this, m = ++this.mark, [bx, by, bz] = this.xyz(b);
    const { nx, ny } = this.world, layer = nx * ny, roof = layer * (this.top + 1), left = (i: number) => { const r = (i / nx) | 0, z = (r / ny) | 0; return Math.abs(i - r * nx - bx) + Math.abs(r - z * ny - by) + Math.abs(z - bz); };
    const stacks: number[][] = []; let low = 2 * left(a), high = low;
    const put = (j: number, i: number, e: number) => { if (map[j] !== FREE || j >= roof || (stamp[j] === m && dist[j] <= e)) return; stamp[j] = m; from[j] = i; dist[j] = e; const f = e + 2 * left(j); (stacks[f] ??= []).push(j); if (f < low) low = f; if (f > high) high = f; };
    stamp[a] = m; from[a] = -1; dist[a] = 0; stacks[low] = [a];
    while (low <= high) {
      const s = stacks[low]; if (!s?.length) { low++; continue; }
      const i = s.pop()!; if (i === b) { const p: number[] = []; for (let j = b; j >= 0; j = from[j]) p.push(j); return p; } const e = dist[i] + 1;
      if (rim[i]) for (const j of this.around(i)) put(j, i, e); else { put(i - 1, i, e); put(i + 1, i, e); put(i - nx, i, e); put(i + nx, i, e); put(i - layer, i, e); put(i + layer, i, e); }
    }
    return [];
  }
  private block(i: number) { const [x, y, z] = this.xyz(i); return Math.floor(x / BLOCK) + 1000 * Math.floor(y / BLOCK) + 1e6 * Math.floor(z / BLOCK); }
  private unknownAround(map: Uint8Array, i: number) {
    const { nx, ny } = this.world, l = nx * ny, x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / l);
    return (x > 0 && !map[i - 1] ? 1 : 0) + (x < nx - 1 && !map[i + 1] ? 1 : 0) + (y > 0 && !map[i - nx] ? 1 : 0) + (y < ny - 1 && !map[i + nx] ? 1 : 0) + (z > 0 && !map[i - l] ? 1 : 0) + (z < this.top && !map[i + l] ? 1 : 0);
  }
  /** The edges of the map of all, in blocks of 5 m. One list for everybody, once a second. */
  private listEdges() {
    const { edge, team } = this, end = this.world.nx * this.world.ny * (this.top + 1); this.spots.clear(); this.spotsAt = this.t + 1;
    for (let i = 0; i < end; i++) if (edge[i] && team[i] === FREE) { const b = this.block(i), s = this.spots.get(b); if (s) { s.gain += edge[i]; if (edge[i] > edge[s.i]) s.i = i; } else this.spots.set(b, { i, gain: edge[i] }); }
    for (const [b, s] of this.spots) if (s.gain < WORTH || (this.barred.get(b) ?? 0) > this.t) this.spots.delete(b);
    // With few edges left, the second task: rooms and roofs that are on the map, but where no camera has been near enough to see a person
    this.blind.clear(); if (this.spots.size > 12) return;
    const { sky, looked } = this, layer = this.world.nx * this.world.ny;
    for (let i = layer; i < end; i++) if (team[i] === FREE && !looked[i] && team[i - layer] === SOLID && (Math.floor(i / layer) < sky[i % layer] || Math.floor(i / layer) > this.world.ground)) { const b = this.block(i), s = this.blind.get(b); if (s) s.gain++; else this.blind.set(b, { i, gain: 1 }); }
    for (const [b, s] of this.blind) if (s.gain < 3 || (this.barred.get(b) ?? 0) > this.t) this.blind.delete(b);
  }
  /** Which edge of the known map to visit: near, with much to see, and that nobody else has taken. */
  private think(d: Drone) {
    this.thinking++; const here = this.index(...d.p), taken = new Set<number>(), g = this.world.ground, fil = d.model.link === "fibre" && d.fibreOk, layer = this.world.nx * this.world.ny;
    for (const o of this.drones) if (o !== d && o.claim >= 0 && (o.linked || d.linked)) taken.add(o.claim);
    const reachM = fil ? d.model.fibre_m! * 0.95 - d.fibre : Infinity, deep = (i: number) => (fil ? Math.max(0, Math.floor(i / layer) - g + 12) * 4 : 0);
    if (!d.linked) return this.thinkAlone(d, here, taken, reachM, deep);
    if (this.t >= this.spotsAt) this.listEdges();
    // How far, without a search: in a straight line, or by the difference of the ways to the meeting point
    const home = this.homeField[here], all: { i: number; b: number; s: number }[] = [];
    const eyes = d.model.sense.person >= 5 && !fil;
    for (const list of eyes ? [this.spots, this.blind] : [this.spots]) for (const [b, { i, gain }] of list) { if (taken.has(b)) continue; const p = this.xyz(i), h = this.homeField[i], far = Math.max(Math.abs(p[0] - d.p[0]) + Math.abs(p[1] - d.p[1]) + Math.abs(p[2] - d.p[2]), h && home ? Math.abs(h - home) : 0); if (far < reachM) all.push({ i, b, s: far - Math.min(30, gain) * 0.8 + deep(i) }); }
    all.sort((x, y) => x.s - y.s);
    for (const c of all.slice(0, 2)) { const path = this.route2(d.map!, here, c.i); if (path.length > 1 && path.length < reachM) { d.goal = c.i; d.claim = c.b; d.path = path; return true; } if (!path.length) { this.barred.set(c.b, this.t + 60); this.spots.delete(c.b); this.blind.delete(c.b); } }
    return false;
  }
  /** Without a link there is only the own map, and the search starts from the mini. */
  private thinkAlone(d: Drone, here: number, taken: Set<number>, reachM: number, deep: (i: number) => number) {
    const map = d.map!, spots = new Map<number, { i: number; dist: number; gain: number }>(); let limit = Infinity;
    this.flood(map, here, (i, dist) => {
      if (dist > limit || dist > 160) return true; const gain = this.unknownAround(map, i); if (!gain || dist < 1 || dist > reachM) return false;
      const b = this.block(i); if (taken.has(b)) return false;
      const s = spots.get(b); if (s) s.gain += gain; else spots.set(b, { i, dist, gain }); if (gain && spots.size === 2) limit = Math.min(limit, dist * 1.3 + 14);
      return false;
    });
    let best: { i: number; b: number; s: number } | null = null;
    for (const [b, { i, dist, gain }] of spots) { const s = dist - Math.min(30, gain) * 0.8 + deep(i); if (gain >= WORTH && (!best || s < best.s)) best = { i, b, s }; }
    if (!best) return false;
    d.goal = best.i; d.claim = best.b; d.path = this.back(best.i); return true;
  }
  /** Where a relay helps most: the last place from which somebody was heard. */
  private helpAt(d: Drone): number {
    const posts = [...this.drones.filter((o) => (o.state === "post" || o.state === "posting") && o !== d).map((o) => (o.state === "post" ? o.p : this.xyz(o.goal))), ...this.brancas.map((b) => b.p)];
    const asks = this.drones.filter((o) => o.map && !o.linked && this.isUp(o) && this.t - o.heard > 12 && posts.every((p) => Math.hypot(p[0] - o.heardAt[0], p[1] - o.heardAt[1], (p[2] - o.heardAt[2]) * 2) > 16)).sort((a, b) => a.heard - b.heard);
    return asks.length ? this.index(...asks[0].heardAt) : -1;
  }
  private begin(d: Drone) { d.state = "exploring"; d.map = this.team.slice(); d.heard = this.t; d.heardAt = [...d.p]; d.thinkAt = this.t; if (this.halted) this.bringHome(d); }
  private bringHome(d: Drone) {
    if (!["exploring", "carrying", "posting", "post"].includes(d.state)) return;
    d.state = "returning"; d.claim = -1; d.tries = 0; d.path = this.route2(d.map!, this.index(...d.p), this.index(...this.world.rally));
  }
  private putDown(d: Drone, text: string, tone: Event["tone"]) { d.p = [...this.floorBelow(d.p)]; d.state = "down"; d.path = []; d.claim = -1; this.say(tone, text); }
  private floorBelow(p: Vec): Vec { let [x, y, z] = p.map(Math.round) as Vec; while (z > 0 && !this.world.solid[this.index(x, y, z - 1)]) z--; return [x, y, z]; }

  private move(d: Drone, dt: number) {
    if (d.state === "cell" || d.state === "home" || d.state === "down") return;
    const life = d.model.flight_min * 60; d.battery -= (dt / life) * (d.state === "post" ? POST_POWER : 1);
    if (d.state === "falling") {
      const age = this.t - d.released;
      if (age < 1.2) d.v[2] -= 9.81 * dt;                                    // folded, away from the carrier
      else { const k = Math.min(1, dt * 1.4); d.v[0] -= d.v[0] * k; d.v[1] -= d.v[1] * k; d.v[2] += (-9 - d.v[2]) * k; }
      const { nx, ny } = this.world; d.p = [Math.max(1, Math.min(nx - 2, d.p[0] + d.v[0] * dt)), Math.max(1, Math.min(ny - 2, d.p[1] + d.v[1] * dt)), d.p[2] + d.v[2] * dt];
      if (d.p[2] <= this.top - 1) { d.p[2] = this.top - 1; if (this.near(d, d.p)) d.p[2] = this.top + 2; else this.begin(d); }
      return;
    }
    if (d.battery <= 0.01) return this.putDown(d, `${d.name} has landed with an empty battery. Its place is on the map`, "warn");
    // Enough for the way back, always
    const left = (d.battery * life - RESERVE) * d.model.speed_ms * 0.7, far = d.homeDist + (d.flown - d.homeFlown);
    if (d.state !== "returning" && left < far) { d.homeDist = 0; return this.bringHome(d); }
    if (d.state === "post") return;
    if (Math.floor(this.t / 0.4) !== Math.floor((this.t - dt) / 0.4)) this.sense(d);

    if (d.state === "exploring") {
      if (!d.linked && d.model.link === "radio" && this.t - d.heard > ALONE && d.pending.length) { d.state = "carrying"; d.claim = -1; d.path = this.route2(d.map!, this.index(...d.p), this.index(...this.world.rally)); }
      else if (d.fibreOk && d.model.fibre_m && d.fibre > d.model.fibre_m * 0.95) return this.post(d, `${d.name} is at the end of its fibre. It lands and links the others`);
      else if (this.t >= d.thinkAt && (!d.path.length || d.map![d.goal] === SOLID || (!this.unknownAround(d.map!, d.goal) && this.looked[d.goal]))) {
        d.thinkAt = this.t + 1.5 + this.r() + d.tries * 2;
        const help = d.code === "XR" && d.linked ? this.helpAt(d) : -1, path = help >= 0 ? this.route2(d.map!, this.index(...d.p), help) : [];
        if (path.length) { d.state = "posting"; d.goal = help; d.path = path; d.claim = -1; }
        else if (this.think(d)) d.tries = 0;
        else if (++d.tries > (d.code === "XR" ? 8 : 5)) { if (d.model.link === "fibre" && d.fibreOk && d.fibre > 20) return this.post(d, `${d.name} has nothing new ahead. It lands and links the others`); return this.bringHome(d); }
      }
      const h = this.homeField[this.index(...d.p)]; if (h > 0) { d.homeDist = h; d.homeFlown = d.flown; }
    }
    this.follow(d, dt);
    if (!d.path.length) {
      if (d.state === "posting") return this.post(d, `${d.name} lands as a radio post in ${this.placeOf(d.p)}`);
      if (d.state === "returning") {
        const r = this.world.rally;
        if (Math.hypot(d.p[0] - r[0], d.p[1] - r[1], d.p[2] - r[2]) < 6) { if (d.linked || d.pending.length) { this.share(d); } d.state = "home"; d.linked = false; d.p = [r[0] - 5 + (d.id % 10), r[1] - 2 + Math.floor(d.id / 10), r[2]]; return; }
        if (this.t >= d.thinkAt) { d.thinkAt = this.t + 3; d.path = this.route2(d.map!, this.index(...d.p), this.index(...r)); if (!d.path.length && ++d.tries > 8) { if (this.think(d)) d.tries = 0; else this.putDown(d, `${d.name} finds no way out. It lands and marks its place`, "warn"); } }
      }
      if (d.state === "carrying") { d.state = "exploring"; d.heard = this.t; }
    }
  }
  private near(d: Drone, p: Vec) { return this.drones.some((o) => o !== d && o.map && o.state !== "home" && Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < GAP * 1.5); }
  private post(d: Drone, text: string) { if (this.near(d, this.floorBelow(d.p))) { d.state = "exploring"; d.path = []; d.thinkAt = this.t + 2; return; } d.p = [...this.floorBelow(d.p)]; d.state = "post"; d.path = []; d.claim = -1; this.say("info", text); }
  /** Along the path, cutting corners where the way is clear, and never closer than GAP to another. */
  private follow(d: Drone, dt: number) {
    const map = d.map!, at = d.path; if (!at.length) return;
    // After touching a corner, from centre to centre for a while: that way is always clear
    let k = 0; if (this.t >= d.careful) for (let n = Math.min(at.length - 1, 6); n > 0; n--) if (this.free(map, d.p, this.xyz(at[n]))) { k = n; break; }
    const to = this.xyz(at[k]), dx = to[0] - d.p[0], dy = to[1] - d.p[1], dz = to[2] - d.p[2], far = Math.hypot(dx, dy, dz);
    if (far < 0.05) { at.splice(0, k + 1); return; }
    const go = Math.min(far, d.model.speed_ms * dt), next: Vec = [d.p[0] + (dx / far) * go, d.p[1] + (dy / far) * go, d.p[2] + (dz / far) * go], cell = this.index(...next);
    if (cell < 0 || this.world.solid[cell]) {
      if (cell >= 0 && map[cell] !== SOLID) this.own(d, cell, SOLID);        // not as the map says: something has fallen
      d.path = this.route2(map, this.index(...d.p), at[at.length - 1]); d.careful = this.t + 4; if (!d.path.length) d.thinkAt = this.t; return;
    }
    if (this.crowded(d, next)) { d.waited += dt; if (d.waited > 1) this.aside(d, dt); if (d.waited > 6) { d.waited = 0; d.path = []; d.thinkAt = this.t + this.r() * 2; } return; }
    d.waited = 0; this.advance(d, next, go); if (k > 0) at.splice(0, k);
  }
  private free(map: Uint8Array, a: Vec, b: Vec) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 4);
    for (let i = 1; i <= n; i++) { const u = i / n, j = this.index(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); if (j < 0 || map[j] !== FREE) return false; }
    return true;
  }
  private crowded(d: Drone, p: Vec) {
    for (const o of this.drones) if (o !== d && o.map && o.state !== "home") { const e = Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]); if (e < GAP && e < Math.hypot(o.p[0] - d.p[0], o.p[1] - d.p[1], o.p[2] - d.p[2])) return true; }
    return false;
  }
  private aside(d: Drone, dt: number) {
    const go = d.model.speed_ms * dt * 0.7, a = this.r() * Math.PI * 2, up = (this.r() - 0.5) * 1.6, p: Vec = [d.p[0] + Math.cos(a) * go, d.p[1] + Math.sin(a) * go, d.p[2] + up * go], i = this.index(...p);
    if (i >= 0 && d.map![i] === FREE && !this.world.solid[i] && !this.crowded(d, p)) this.advance(d, p, go);
  }
  private advance(d: Drone, p: Vec, go: number) {
    d.p = p; d.flown += go;
    if (d.fibreOk && d.model.fibre_m && d.branca >= 0) {
      d.fibre += go; const l = d.line.at(-1)!; if (Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) > 1.5) d.line.push([...p]);
      if (d.fibre >= d.model.fibre_m) { d.fibreOk = false; this.say("info", `${d.name} lets go of its fibre and comes back by radio`); }
    }
    for (const o of this.drones) if (o !== d && o.map && o.state !== "home" && o.state !== "falling") { const e = Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]); if (e < this.closest) this.closest = e; }
  }
}
