import { Mission } from "@mussol/engine";
import type { FromWorker, ToWorker } from "./protocol";
let m: Mission, speed = 4, owed = 0, last = performance.now(), saidAt = 0, linesAt = 0;
const say = (x: FromWorker, move: Transferable[] = []) => (self as unknown as Worker).postMessage(x, move);
const STEP = 0.2;

function snap() {
  if (m.fresh.length) { const at = Int32Array.from(m.fresh); m.fresh.length = 0; say({ kind: "voxels", at }, [at.buffer]); }
  say({ kind: "snap", snap: {
    t: m.t, phase: m.phase, speed, coverage: m.coverage, volume: m.known, jammed: m.jammed, recovery: m.recovery && { ...m.recovery }, carrier: { ...m.carrier }, brancas: m.brancas.map((b) => ({ id: b.id, p: b.p, state: b.state, docked: b.docked.length })),
    minis: m.drones.map((d) => ({ id: d.id, code: d.code, name: d.name, state: d.state, p: d.p, battery: Math.max(0, d.battery), linked: d.linked, hops: d.hops, via: d.via, fibre: d.fibre, fibreOk: d.fibreOk, voxels: d.voxels, packed: d.packed, heard: d.heard, place: d.state === "cell" ? "On board" : d.packed ? "In its cassette" : d.state === "home" ? "Meeting point" : m.placeOf(d.p), branca: d.branca })),
    finds: m.finds, events: m.events.slice(-250), levels: m.levels, history: m.history,
  } });
}
function lines() { say({ kind: "lines", lines: m.drones.filter((d) => d.line.length > 1).map((d) => ({ id: d.id, ok: d.fibreOk, at: Float32Array.from([...d.line, ...(d.fibreOk ? [d.p] : [])].flat()) })) }); }
function fresh(o: Extract<ToWorker, { kind: "new" }>) {
  m = new Mission({ site: o.site, fibre: o.fibre, seed: o.seed }); speed = o.speed; owed = 0; const w = m.world;
  say({ kind: "site", site: { id: w.id, name: w.name, brief: w.brief, nx: w.nx, ny: w.ny, nz: w.nz, ground: w.ground, rally: w.rally, anchors: w.anchors, places: w.places, fibre: o.fibre, runway: m.runway } });
  if (o.start) m.start(); snap(); lines();
}
setInterval(() => {
  const now = performance.now(), gone = Math.min(250, now - last); last = now; if (!m) return;
  owed = Math.min(owed + (gone / 1000) * speed, speed * 0.6);
  while (owed >= STEP && performance.now() - now < 45) { m.step(STEP); owed -= STEP; }
  if (now - saidAt > 80 && speed > 0) { saidAt = now; snap(); if (now - linesAt > 400) { linesAt = now; lines(); } }
}, 33);
self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.kind === "new") return fresh(data); if (!m) return;
  if (data.kind === "start") m.start(); else if (data.kind === "speed") speed = data.value; else if (data.kind === "recall") m.recall(); else if (data.kind === "recallOne") m.recallOne(data.id);
  else if (data.kind === "cut") m.cutFibre(data.id); else if (data.kind === "jam") m.jam(data.on); else if (data.kind === "lose") m.lose(data.n); else if (data.kind === "shock") m.aftershock(); else if (data.kind === "decide") m.decide(data.id, data.verdict);
  else if (data.kind === "way") { say({ kind: "way", id: data.id, at: m.way(data.id) }); return; }
  snap();
};
