// The same mission with and without fibre. Usage: node packages/engine/test/bench.ts <district|mine> [first seed] [last seed]
import { Mission, type SiteId } from "../src/index.ts";
const [site = "district", a = "1", b = "2"] = process.argv.slice(2), rows = [];
for (const [name, o] of [["fibre and relays", {}], ["relays, no fibre", { fibre: false }], ["radio alone", { fibre: false, relays: false }]] as const) for (let seed = +a; seed <= +b; seed++) {
  const m = new Mission({ site: site as SiteId, seed, ...o }); m.start(); let at = 0, t90 = 0;
  while (m.phase !== "done" && m.t < 1800) { m.step(); if (!at && m.t >= 180) at = m.coverage; if (!t90 && m.coverage >= 0.9) t90 = m.t; }
  const mid = m.history.filter((h) => h.air > 3), people = m.world.warm.filter((h) => h.person).length;
  rows.push({ site, name, seed, "map at 3 min": +(at * 100).toFixed(1), "s to 90 %": Math.round(t90), "map at the end": +(m.coverage * 100).toFixed(1), "linked %": Math.round((mid.reduce((n, h) => n + h.linked / h.air, 0) / mid.length) * 100), people: `${m.finds.filter((f) => m.world.warm[f.warm].person).length}/${people}`, "s to first": Math.round(m.finds[0]?.at ?? 0), minutes: +(m.t / 60).toFixed(1), home: m.count((d) => d.state === "home"), "closest m": +m.closest.toFixed(2) });
}
console.table(rows);
