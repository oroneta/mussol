import assert from "node:assert/strict";
import { test } from "node:test";
import { Mission, makeWorld, MINIS, reach, type SiteId } from "../src/index.ts";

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
  const t = m.t; while (m.phase !== "done" && m.t < t + 400) m.step(); assert.equal(m.phase, "done"); assert.equal(m.count((d) => d.state === "home"), 40);
});

test("every mini can stay in the air for longer than a mission of 12 minutes", () => { for (const x of MINIS) assert.ok(x.flight_min > 12, x.name); });
void run;
