import assert from "node:assert/strict";
import { test } from "node:test";
import { CARRIERS, Mission, makeWorld, MINIS, reach, type SiteId } from "../src/index.ts";

const run = (m: Mission, until = 2400) => { m.start(); while (m.phase !== "done" && m.t < until) m.step(); return m; };
const safe = (m: Mission) => { for (const d of m.drones) if (d.map && d.state !== "falling") assert.equal(m.world.solid[m.index(...d.p)], 0, `${d.name} is inside of something`); };

test("a site is always the same for the same seed, and people can be reached", () => {
  for (const id of ["district", "mine"] as SiteId[]) {
    const a = makeWorld(id, 3), b = makeWorld(id, 3); assert.deepEqual(a.solid, b.solid); assert.deepEqual(a.warm, b.warm);
    const ok = reach(a, a.rally); for (const h of a.warm) assert.ok(ok[h.pos[0] + a.nx * (h.pos[1] + a.ny * h.pos[2])]);
    for (const p of [a.rally, ...a.anchors]) assert.equal(a.solid[p[0] + a.nx * (p[1] + a.ny * p[2])], 0, "a landing place is free");
  }
});

for (const site of ["district", "mine"] as SiteId[]) test(`${site}: 40 minis map it, keep apart and come back`, () => {
  const m = new Mission({ site }); m.start(); let n = 0;
  assert.equal(m.drones.length, 40);
  while (m.phase !== "done" && m.t < 1500) { m.step(); if (++n % 25 === 0) safe(m); }
  assert.equal(m.phase, "done"); assert.ok(m.coverage > 0.95, `coverage ${m.coverage}`);
  assert.equal(m.count((d) => d.state === "home"), 40); assert.ok(m.closest >= 0.99, `closest ${m.closest}`);
  assert.ok(m.drones.every((d) => d.battery > 0.05)); assert.ok(m.finds.length >= m.world.warm.length - 1);
  for (const d of m.drones) if (d.model.fibre_m) assert.ok(d.fibre <= d.model.fibre_m + 1);
  for (const f of m.finds) { const w = m.way(f.id); assert.ok(w.length > 1, `no way to ${f.place}`); for (const p of w) assert.equal(m.world.solid[m.index(...p)], 0); }
});

test("the map of all only has what somebody has seen and told", () => {
  const m = new Mission({ site: "mine" }); m.start(); while (m.t < 170) m.step();
  for (let i = 0; i < m.team.length; i++) if (m.team[i]) assert.equal(m.team[i] === 2, !!m.world.solid[i]);
  const alone = m.drones.find((d) => d.map && !d.linked && d.pending.length); if (alone) assert.ok(alone.pending.some((i) => m.team[i] !== alone.map![i]));
});

test("a cut fibre, five minis lost, interference and an aftershock: the rest finish and nobody is forgotten", () => {
  const m = new Mission({ site: "district" }); m.start(); while (m.t < 150) m.step();
  assert.ok(m.cutFibre()); m.lose(5); assert.equal(m.count((d) => d.state === "down"), 5);
  m.jam(true); while (m.t < 190) m.step(); m.jam(false); m.aftershock();
  while (m.phase !== "done" && m.t < 2000) m.step();
  assert.equal(m.phase, "done"); assert.ok(m.coverage > 0.85); assert.equal(m.count((d) => d.state === "home" || d.state === "down"), 40);
});

test("Return all brings everybody home", () => {
  const m = new Mission({ site: "district" }); m.start(); while (m.t < 160) m.step(); m.recall();
  const t = m.t; while (m.phase !== "done" && m.t < t + 700) m.step(); assert.equal(m.phase, "done"); assert.equal(m.count((d) => d.state === "home"), 40);
});

test("after the last mini, the Duc lands, changes its cassette and takes off", () => {
  const m = new Mission({ site: "district" }); m.start(); while (m.t < 160) m.step(); m.recall(); while (!m.recovery && m.t < 900) m.step();
  const steps: string[] = [], { ground, places } = m.world, C = CARRIERS[0]; let last = [...m.carrier.p], fast = 0, low = Infinity;
  while (m.phase !== "done" && m.t < 1500) {
    m.step(); const r = m.recovery!, p = m.carrier.p; if (steps.at(-1) !== r.step) steps.push(r.step); fast = Math.max(fast, Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) / 0.2); last = [...p];
    assert.ok(p[2] >= ground - 1e-6, "never under the ground"); for (const { box, top } of places) if (p[0] > box[0] - 5 && p[0] < box[2] + 5 && p[1] > box[1] - 5 && p[1] < box[3] + 5) low = Math.min(low, p[2] - top);
    if (r.step === "out" || r.step === "in") assert.deepEqual(p, m.runway.stop);
  }
  assert.deepEqual(steps, ["landing", "out", "in", "takeoff"]); assert.ok(fast < C.release_ms * 1.1, `it jumps: ${fast} m/s`); assert.ok(low > 15, `${low} m over a roof`);
  assert.equal(m.recovery!.packed, C.cells); assert.equal(m.count((d) => d.packed), C.cells); assert.ok(m.t - m.backAt < 300); assert.ok(m.runway.stop[0] + C.takeoff_m <= m.runway.to[0]);
});

test("Return all in the middle of the release: the cells close, and whoever is out comes straight back", () => {
  for (const site of ["district", "mine"] as SiteId[]) {
    const m = new Mission({ site }); m.start(); while (m.count((d) => d.state !== "cell") < 15) m.step(); const out = m.count((d) => d.state !== "cell"), t = m.t; m.recall(); while (!m.recovery && m.t < t + 400) m.step();
    assert.ok(m.backAt && m.backAt - t < 150, `${site}: ${m.backAt - t} s`); assert.equal(m.count((d) => d.state === "home"), out); assert.equal(m.count((d) => d.state === "cell"), 40 - out);
    while (m.phase !== "done" && m.t < t + 800) m.step(); assert.equal(m.phase, "done");
  }
});

test("called back before the release, the Duc lands with everybody on board", () => {
  const m = new Mission({ site: "mine" }); m.start(); while (m.t < 40) m.step(); m.recall(); while (m.phase !== "done" && m.t < 600) m.step();
  assert.equal(m.phase, "done"); assert.equal(m.count((d) => d.state === "cell"), 40); assert.deepEqual(m.carrier.p, m.runway.stop); assert.equal(m.recovery!.change, false);
});

test("every mini can stay in the air for longer than a mission of 12 minutes", () => { for (const x of MINIS) assert.ok(x.flight_min > 12, x.name); });
void run;
