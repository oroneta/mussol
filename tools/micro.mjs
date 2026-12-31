// Takes the outside of the Micro of Oroneta (QN035), and writes it small enough for the web: apps/demo/src/three/micro.bin and micro.json.
// The minis of Mussol are the Micro at the size of a 3 inch propeller, with arms and blades that fold.
// Usage: node tools/micro.mjs <path to QN035.glb>     Only needed when the Micro changes.
import { readFileSync, writeFileSync } from "node:fs";
const d = readFileSync(process.argv[2]), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n);
const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), w = a.type === "VEC3" ? 3 : 1, C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new C(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + a.count * w * C.BYTES_PER_ELEMENT)); };
const parts = new Map();
/** Adds triangles to a part. X forward, Y up, Z to the right. */
function put(name, mesh, keep = () => true, turn = 0) {
  const p = j.meshes[mesh].primitives[0], P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), I = read(p.indices), q = parts.get(name) ?? { pos: [], nor: [], idx: [] }, map = new Map(), c = Math.cos(turn), s = Math.sin(turn); parts.set(name, q);
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], mid = [0, 1, 2].map((k) => (P[v[0] * 3 + k] + P[v[1] * 3 + k] + P[v[2] * 3 + k]) / 3); if (!keep(mid)) continue;
    for (const i of v) { if (!map.has(i)) { map.set(i, q.pos.length / 3); for (const [from, to] of [[P, q.pos], [N, q.nor]]) { const x = from[i * 3], y = from[i * 3 + 1]; to.push(x * c - y * s, from[i * 3 + 2], -(x * s + y * c)); } } q.idx.push(map.get(i)); }
  }
}
const find = (name) => j.nodes.find((x) => x.name === name).mesh;
for (const [from, to] of [["body_shell", "shell"], ["fins_shell", "shell"], ["body_graphite", "graphite"], ["body_smoke", "smoke"], ["lights_violet_light", "accent"], ["camera_lens", "lens"], ["camera_alu_black", "graphite"], ["camera_aluminium", "metal"], ["lights_light", "lamp"], ["frame_pa_cf", "carbon"]]) put(`body.${to}`, find(from));
put("body.strobe", find("lights_light_green"), ([x]) => x < -0.07);
// Arms: one for each corner, from the front right and then round
[[1, -1], [1, 1], [-1, -1], [-1, 1]].forEach(([sx, sy], k) => {
  const mine = ([x, y]) => Math.sign(x) === sx && Math.sign(y) === sy, motor = [1, 3, 4, 2][k];
  for (const [from, to] of [["arms_carbon", "carbon"], ["arms_shell", "shell"], ["arms_pa_cf", "carbon"], ["legs_graphite", "graphite"], ["legs_gold", "gold"], ["lights_light_red", "red"]]) put(`arm${k}.${to}`, find(from), mine);
  put(`arm${k}.green`, find("lights_light_green"), (p) => p[0] > -0.07 && mine(p));
  for (const [from, to] of [["motor", "motor"], ["steel", "metal"], ["violet_light", "accent"]]) put(`arm${k}.${to}`, find(`motor_${motor}_${from}`));
});
// One blade for each sense of turn, with its third of the hub, laid along X
for (const [name, m] of [["bladeA", 1], ["bladeB", 3]]) {
  const mesh = find(`propeller_${m}`), P = read(j.meshes[mesh].primitives[0].attributes.POSITION); let far = 0, tip = 0;
  for (let i = 0; i < P.length; i += 3) { const r = Math.hypot(P[i], P[i + 1]); if (r > far) { far = r; tip = Math.atan2(P[i + 1], P[i]); } }
  const T = read(j.meshes[find(`propeller_${m}_throat`)].primitives[0].attributes.POSITION); far = 0; for (let i = 0; i < T.length; i += 3) { const r = Math.hypot(T[i], T[i + 1]); if (r > far) { far = r; tip = Math.atan2(T[i + 1], T[i]); } }
  const mine = ([x, y]) => Math.cos(Math.atan2(y, x) - tip) > 0.5; put(`${name}.blade`, mesh, mine, -tip); put(`${name}.accent`, find(`propeller_${m}_throat`), mine, -tip);
}
// 16 bits for a position, inside 0.1 m, and 8 for a normal
const list = [], out = []; let at = 0; const push = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc((4 - (b.length % 4)) % 4), o = at; out.push(b, pad); at += b.length + pad.length; return o; };
for (const [name, q] of parts) if (q.idx.length) list.push({ name, n: q.pos.length / 3, t: q.idx.length, p: push(Int16Array.from(q.pos, (v) => Math.round((v / 0.1) * 32767))), k: push(Int8Array.from(q.nor, (v) => Math.round(v * 127))), i: push(Uint16Array.from(q.idx)) });
const dir = new URL("../apps/demo/src/three/", import.meta.url); writeFileSync(new URL("micro.bin", dir), Buffer.concat(out)); writeFileSync(new URL("micro.json", dir), JSON.stringify(list) + "\n");
console.log(`${list.length} parts, ${list.reduce((a, x) => a + x.n, 0)} points, ${Math.round(at / 1024)} kB`);
