import * as T from "three";
import PARTS from "./micro.json";
/** The aircraft of Mussol, in metres, drawn by code. X forward, Y up. Concept shapes, with the sizes of spec/fleet.json. */
const mat = (color: number, rough = 0.5, metal = 0.1, more: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
const M = {
  skin: mat(0x3a3d45, 0.62, 0.15, { envMapIntensity: 0.75 }), seam: mat(0x131419, 0.9), light: mat(0xa9adb8, 0.5, 0.05), graphite: mat(0x26262d, 0.55, 0.15), dark: mat(0x08080b, 0.6, 0.1), glass: mat(0x05060a, 0.08, 0.6), metal: mat(0x9a9fad, 0.3, 0.9), carbon: mat(0x15151a, 0.55, 0.2), motor: mat(0x2a2833, 0.3, 0.85), gold: mat(0xf2b74c, 0.25, 0.95),
  smoke: new T.MeshPhysicalMaterial({ color: 0x0d0a16, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }), blade: mat(0x7b8089, 0.45, 0, { side: T.DoubleSide }), fibre: mat(0x8fdfe8, 0.35, 0.1),
  violet: mat(0x4a2dff, 0.4, 0, { emissive: 0x3a1cff, emissiveIntensity: 0.9 }), cyan: mat(0x00c2d7, 0.35, 0, { emissive: 0x00c2d7, emissiveIntensity: 0.7 }), amber: mat(0xffb547, 0.4, 0, { emissive: 0xffa020, emissiveIntensity: 0.5 }), pink: mat(0xe667b5, 0.4, 0, { emissive: 0xe667b5, emissiveIntensity: 0.5 }), lamp: mat(0xfff6e0, 0.3, 0, { emissive: 0xfff3d6, emissiveIntensity: 0.9 }), red: mat(0xf22633, 0.3, 0, { emissive: 0xf22633, emissiveIntensity: 0.6 }), green: mat(0x19d872, 0.3, 0, { emissive: 0x19d872, emissiveIntensity: 0.6 }),
};
const add = (g: T.Object3D, geo: T.BufferGeometry, m: T.Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0]) => { const x = new T.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); g.add(x); return x; };

/** A body through sections: [x, half width, up, down, height of the middle, squareness]. */
function loft(sections: [number, number, number, number, number, number][], n = 40) {
  const pos: number[] = [], idx: number[] = [];
  for (const [x, w, up, down, y, q] of sections) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / q; pos.push(x, y + Math.sign(s) * Math.abs(s) ** e * (s > 0 ? up : down), Math.sign(c) * Math.abs(c) ** e * w); }
  for (let k = 0; k < sections.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const both = (m: T.Material) => { const c = m.clone(); c.side = T.DoubleSide; return c; };

/* ---------- Duc: a flying wing. Drawn with 5.2 m of span, and shown by its real size against the cells: 4.4 m for Duc 40 and 9.2 m for Duc 240 ---------- */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const along = (pts: [number, number][], z: number) => { let k = 1; while (k < pts.length - 1 && z > pts[k][0]) k++; const [a, x] = pts[k - 1], [b, y] = pts[k]; return x + ((y - x) * clamp((z - a) / (b - a))); };
const HALF = 2.6, KNOTS = [0, 0.26, 0.34, 1.05, 2.45, HALF], TE: [number, number][] = [[0, -1], [0.26, -1], [0.34, -0.82], [1.05, -0.37], [2.45, -1.13], [HALF, -0.74]];
const nose = (z: number) => 1.25 - 0.7 * Math.abs(z), tail = (z: number) => along(TE, Math.abs(z));
const foil = (u: number) => 10 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
const FLOOR = -0.135, WIDE = 0.4;
function skin(x: number, z: number, top: boolean) {
  const w = Math.abs(z), a = nose(z), b = tail(z), u = clamp((a - x) / (a - b));
  if (top) {
    const back = 0.17 * smooth(0.95, 0.3, x) * (1 - 0.72 * smooth(-0.35, -1, x)) * (1 - smooth(0.1 + 0.15 * smooth(-0.3, -0.95, x), 0.34 - 0.05 * smooth(-0.3, -0.95, x), w)), side = 0.06 * smooth(0.62, 0.25, x) * smooth(-0.72, -0.2, x) * (1 - smooth(0.05, 0.24, Math.abs(w - 0.43)));
    return foil(u) * along([[0, 0.12], [0.35, 0.11], [0.8, 0.072], [1.1, 0.052], [2.35, 0.028], [HALF, 0.012]], w) + back + side;
  }
  const flat = smooth(1.02, 0.78, x) * smooth(-0.99, -0.52, x) * (1 - smooth(WIDE, WIDE + 0.5, w)) * smooth(0, 0.2, u) * smooth(1, 0.86, u), y = -foil(u) * along([[0, 0.05], [0.5, 0.045], [1.1, 0.026], [HALF, 0.008]], w);
  return y + (FLOOR - y) * flat;
}
function surface(top: boolean, fine: boolean, hole?: (x: number, z: number) => boolean) {
  const zs: number[] = []; KNOTS.slice(1).forEach((b, k) => { const a = KNOTS[k], n = Math.max(2, Math.ceil((b - a) / (fine ? 0.022 : 0.07))); for (let i = 0; i < n; i++) zs.push(a + ((b - a) * i) / n); }); zs.push(HALF);
  const st = [...zs.slice(1).reverse().map((z) => -z), ...zs], m = fine ? 110 : 36, pos: number[] = [], idx: number[] = [];
  for (const z of st) for (let i = 0; i <= m; i++) { const u = (1 - Math.cos((i / m) * Math.PI)) / 2, x = nose(z) + (tail(z) - nose(z)) * u; pos.push(x, skin(x, z, top), z); }
  for (let k = 0; k < st.length - 1; k++) for (let i = 0; i < m; i++) { const a = k * (m + 1) + i, b = a + m + 1; if (hole?.((pos[a * 3] + pos[b * 3 + 3]) / 2, (st[k] + st[k + 1]) / 2)) continue; if (top) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A line that lies on the skin: the joints between panels, and the lights. */
function seam(pts: [number, number][], top: boolean, r: number) {
  const p: T.Vector3[] = []; pts.slice(1).forEach(([x1, z1], k) => { const [x0, z0] = pts[k], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.03); for (let i = k ? 1 : 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; p.push(new T.Vector3(x, skin(x, z, top), z)); } });
  const path = new T.CurvePath<T.Vector3>(); for (let i = 1; i < p.length; i++) path.add(new T.LineCurve3(p[i - 1], p[i])); return new T.TubeGeometry(path as unknown as T.Curve<T.Vector3>, p.length * 2, r, 5);
}
/** The carrier. `open` turns the doors of the bay. In the scene, where it is small, `far` leaves out what cannot be seen. */
export function duc(big = false, open = 1, far = false) {
  const g = new T.Group(), k = 5.2 / (big ? 9.2 : 4.4), px = 0.092 * k, pz = 0.086 * k, gap = 0.03 * k, W = 6 * px, D = 6 * pz;
  const bays: [number, number][] = big ? [-1, 0, 1].flatMap((i) => [-1, 1].map((s) => [-0.06 + i * (W + gap), (s * (D + gap)) / 2] as [number, number])) : [[-0.1, 0]];
  const x0 = Math.min(...bays.map((b) => b[0])) - W / 2 - 0.012, x1 = Math.max(...bays.map((b) => b[0])) + W / 2 + 0.012, zb = Math.max(...bays.map((b) => b[1])) + D / 2 + 0.012;
  add(g, surface(true, !far), M.skin); add(g, surface(false, !far, open > 0.02 ? (x, z) => x > x0 && x < x1 && Math.abs(z) < zb : undefined), M.skin);
  // The intake on the back, a cut diamond, and the flat exhaust that the wing hides from below
  const mouth: [number, number, number, number, number, number][] = [[0.66, 0.17, 0.15, 0.03, 0.145, 1.45], [0.4, 0.2, 0.165, 0.05, 0.155, 1.6], [0.05, 0.23, 0.135, 0.05, 0.165, 1.9], [-0.35, 0.2, 0.06, 0.05, 0.16, 2]];
  add(g, loft(mouth, 64), M.skin); add(g, loft([[0.664, 0.145, 0.125, 0.012, 0.15, 1.45], [0.663, 0.001, 0.001, 0.001, 0.17, 1.45]], 64), both(M.dark)); add(g, loft([[0.668, 0.172, 0.152, 0.032, 0.145, 1.45], [0.662, 0.146, 0.126, 0.013, 0.15, 1.45]], 64), both(M.graphite));
  add(g, new T.BoxGeometry(0.02, 0.036, 0.46), M.dark, [-0.992, 0.024, 0]); add(g, new T.BoxGeometry(0.09, 0.005, 0.5), M.graphite, [-0.955, 0.053, 0]);
  if (!far) {
    const mirror = (l: [number, number][], top: boolean, r = 0.0032, m: T.Material = M.seam) => { for (const s of [1, -1]) add(g, seam(l.map(([x, z]) => [x, z * s] as [number, number]), top, r), m); };
    const lip = (z: number, d: number): [number, number] => [nose(z) - d, z], rim = (z: number, d: number): [number, number] => [tail(z) + d, z];
    for (const top of [true, false]) {
      mirror([lip(0.62, 0.16), lip(2.34, 0.13)], top); mirror([rim(1.12, 0.17), rim(2.38, 0.17)], top); for (const z of [1.12, 1.74, 2.38]) mirror([rim(z, 0.17), rim(z, 0.01)], top);   // leading edge, and the two surfaces that steer
      mirror([lip(2.34, 0.13), rim(2.38, 0.17)], top); mirror([lip(1.12, 0.145), rim(1.12, 0.17)], top); mirror([rim(0.42, 0.13), rim(0.98, 0.13), rim(0.98, 0.01)], top); mirror([rim(0.42, 0.13), rim(0.42, 0.01)], top);
    }
    mirror([[0.02, 0.62], [-0.32, 0.62], [-0.32, 0.8], [-0.12, 0.92], [0.12, 0.92], [0.02, 0.62]], true); mirror([[0.98, 0.0], [0.86, 0.11], [0.74, 0.0]], true); mirror([[-0.45, 0.02], [-0.45, 0.17], [-0.84, 0.17], [-0.84, 0.02]], true);
    // Two hatches in front of the bay, one for each Branca
    if (!big) mirror([[0.5, 0.05], [0.42, 0.15], [0.5, 0.29], [0.64, 0.29], [0.72, 0.15], [0.64, 0.05], [0.5, 0.05]], false);
  }
  // The brow of the owl: two lights at the nose, and its two eyes under it
  for (const s of [1, -1]) {
    add(g, seam([[nose(0.09) - 0.045, 0.09 * s], [nose(0.42) - 0.045, 0.42 * s]], true, 0.0075), M.violet);
    const e = 0.93, y = skin(e, 0.085, false); add(g, new T.SphereGeometry(0.045, 28, 18), M.glass, [e, y + 0.012, 0.085 * s]); add(g, new T.TorusGeometry(0.047, 0.005, 10, 36), M.violet, [e, y + 0.003, 0.085 * s], [Math.PI / 2, -0.25, 0]);
    add(g, new T.SphereGeometry(0.016, 12, 8), s > 0 ? M.green : M.red, [nose(2.5) - 0.02, 0.008, 2.5 * s]);
  }
  if (open <= 0.02) { if (!far) { add(g, seam([[x0, -zb], [x1, -zb], [x1, zb], [x0, zb], [x0, -zb]], false, 0.004), M.seam); add(g, seam([[x0, 0], [x1, 0]], false, 0.004), M.seam); } return g; }
  // The bay: cells that stand upright, each with a mini nose down
  const L = x1 - x0, cx = (x0 + x1) / 2, y = FLOOR, deep = 0.13 * (big ? 0.7 : 1);
  add(g, new T.BoxGeometry(L, 0.006, zb * 2), M.dark, [cx, y + deep, 0]); for (const s of [1, -1]) { add(g, new T.BoxGeometry(L + 0.02, deep, 0.012), M.graphite, [cx, y + deep / 2, zb * s]); add(g, new T.BoxGeometry(0.012, deep, zb * 2), M.graphite, [s > 0 ? x1 : x0, y + deep / 2, 0]); }
  const o = new T.Object3D(), many = (geo: T.BufferGeometry, m: T.Material, at: [number, number, number, number, number, number][]) => { const q = new T.InstancedMesh(geo, m, at.length); at.forEach(([x, h, z, a, b, c], i) => { o.position.set(x, h, z); o.scale.set(a, b, c); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); g.add(q); return q; }, unit = new T.BoxGeometry(1, 1, 1), t = 0.007 * (big ? 0.6 : 1);
  const grid = many(unit, M.graphite, bays.flatMap(([bx, bz]) => Array.from({ length: 7 }, (_, i) => i).flatMap((i) => [[bx + (i - 3) * px, y + 0.05, bz, t, 0.09, D], [bx, y + 0.05, bz + (i - 3) * pz, W, 0.09, t]] as [number, number, number, number, number, number][])));
  grid.name = "cells"; many(unit, M.violet, bays.flatMap(([bx, bz]) => [-1, 1].flatMap((s) => [[bx, y + 0.003, bz + (s * D) / 2, W, 0.004, t], [bx + (s * W) / 2, y + 0.003, bz, t, 0.004, D]] as [number, number, number, number, number, number][])));
  if (!far) {
    // From below one sees the face of each mini: the head, the visor and the light
    const f = k * 0.76, cells = bays.flatMap(([bx, bz]) => Array.from({ length: 36 }, (_, i) => [bx + ((i % 6) - 2.5) * px, bz + (Math.floor(i / 6) - 2.5) * pz])), put = (dx: number, dy: number, a: number, b: number, c: number) => cells.map(([x, z]) => [x + dx * f, y + dy * f, z, a * f, b * f, c * f] as [number, number, number, number, number, number]);
    many(loft([[-0.5, 0.5, 0.5, 0.5, 0, 3], [0.36, 0.5, 0.5, 0.5, 0, 3], [0.5, 0.4, 0.4, 0.4, 0, 3]], 20).rotateZ(-Math.PI / 2), M.light, put(0, 0.062, 0.078, 0.07, 0.05)); many(unit, M.glass, put(0.012, 0.026, 0.034, 0.006, 0.034)); many(unit, M.lamp, put(-0.026, 0.026, 0.006, 0.006, 0.026));
    many(new T.CylinderGeometry(0.5, 0.5, 1, 14), M.metal, cells.flatMap(([x, z]) => [1, -1].map((s) => [x, y + 0.055 * f, z + s * 0.041 * f, 0.022 * f, 0.06 * f, 0.022 * f] as [number, number, number, number, number, number])));
  }
  for (const s of [1, -1]) { const h = new T.Group(); h.name = "door"; h.userData.side = s; h.position.set(cx, y, zb * s); h.rotation.x = -s * open * 1.62; g.add(h); add(h, new T.BoxGeometry(L, 0.009, zb - 0.004), M.skin, [0, -0.003, (-zb / 2) * s]); }
  return g;
}

/* ---------- The minis: the Micro of Oroneta, at the size of a 3 inch propeller, with arms and blades that fold ---------- */
const store = await fetch(new URL("./micro.bin", import.meta.url)).then((r) => r.arrayBuffer());
const MICRO = new Map(PARTS.map(({ name, n, t, p, k, i }) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(Float32Array.from(new Int16Array(store, p, n * 3), (v) => (v / 32767) * 0.1), 3)); g.setAttribute("normal", new T.BufferAttribute(new Int8Array(store, k, n * 3), 3, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(store, i, t), 1)); return [name, g]; }));
const SCALE = 3 / 3.5;
/** `open` goes from 0, folded for its cell, to 1. `far` is the same shape with plain arms, for the scene. */
export function mini(code: string, open = 1, far = false) {
  const out = new T.Group(), g = new T.Group(), fil = code[0] === "F", accent = fil ? M.cyan : code === "XT" ? M.amber : code === "XR" ? M.pink : M.violet; g.scale.setScalar(SCALE); out.add(g);
  const PAINT: Record<string, T.Material> = { shell: M.light, graphite: M.graphite, smoke: M.smoke, accent, lens: M.glass, metal: M.metal, lamp: M.lamp, carbon: M.carbon, strobe: M.green, gold: M.gold, red: M.red, green: M.green, motor: M.motor, blade: M.blade };
  const put = (to: T.Object3D, part: string) => { for (const [name, geo] of MICRO) { const [p, m] = name.split("."); if (p === part && !(far && ["lens", "metal", "carbon"].includes(m))) to.add(new T.Mesh(geo, PAINT[m])); } };
  put(g, "body");
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], k) => {
    // Folded, the front arms close forward and the rear ones back, along the body
    const hinge = new T.Group(), arm = new T.Group(), rx = 0.016 * sx, rz = 0.017 * sz, wide = Math.atan2(0.07 - 0.017, 0.05 - 0.016), shut = 0.3; hinge.position.set(rx, 0, rz); arm.position.set(-rx, 0, -rz); hinge.rotation.y = sx * sz * (wide - shut) * (1 - open); g.add(hinge); hinge.add(arm);
    if (far) { add(arm, new T.BoxGeometry(0.064, 0.008, 0.009), M.light, [0.033 * sx, 0, 0.0435 * sz], [0, -sx * sz * wide, 0]); add(arm, new T.CylinderGeometry(0.01, 0.005, 0.05, 6), M.graphite, [0.05 * sx, -0.007, 0.07 * sz]); } else put(arm, `arm${k}`);
    const prop = new T.Group(); prop.name = "prop"; prop.userData.turn = k === 0 || k === 3 ? 1 : -1; prop.position.set(0.05 * sx, 0.0206, 0.07 * sz); arm.add(prop);
    for (let b = 0; b < 3; b++) { const blade = new T.Group(), home = (sx > 0 ? Math.PI : 0) + (b - 1) * 0.16 - sx * sz * (wide - shut); blade.rotation.y = T.MathUtils.lerp(home, home + (b - 1) * 1.934, open); prop.add(blade); if (far) add(blade, new T.BoxGeometry(0.04, 0.0015, 0.008), M.blade, [0.022, 0, 0]); else put(blade, k === 0 || k === 3 ? "bladeA" : "bladeB"); }
  });
  if (code === "XL") { /* It stands on the back, and looks over the mask */ add(g, new T.CylinderGeometry(0.015, 0.0185, 0.0165, 40), M.graphite, [-0.012, 0.03775, 0]); add(g, new T.CylinderGeometry(0.0145, 0.0145, 0.011, 40), M.smoke, [-0.012, 0.0515, 0]); add(g, new T.CylinderGeometry(0.0152, 0.015, 0.0035, 40), M.graphite, [-0.012, 0.0587, 0]); add(g, new T.TorusGeometry(0.0149, 0.0006, 8, 48), M.violet, [-0.012, 0.0568, 0], [Math.PI / 2, 0, 0]); }
  if (code === "XT") { add(g, new T.BoxGeometry(0.02, 0.009, 0.0085), M.graphite, [0.05, -0.0125, 0]); add(g, loft([[0.042, 0.0085, 0.006, 0.006, -0.0195, 4], [0.071, 0.0085, 0.006, 0.006, -0.0195, 4], [0.0735, 0.0075, 0.005, 0.005, -0.0195, 4], [0.0736, 0.0001, 0.0001, 0.0001, -0.0195, 4]], 32), M.graphite); add(g, new T.CylinderGeometry(0.0042, 0.0042, 0.003, 28), M.amber, [0.0735, -0.0195, 0], [0, 0, Math.PI / 2]); add(g, new T.SphereGeometry(0.0034, 18, 12), M.glass, [0.0742, -0.0195, 0]); }
  if (code === "XR") for (const s of [1, -1]) { const a = new T.Group(); a.position.set(-0.03, 0.0365, 0.0125 * s); add(g, new T.CylinderGeometry(0.003, 0.0042, 0.007, 20), M.graphite, [-0.03, 0.0345, 0.0125 * s]); a.rotation.set(s * 0.3 * open, 0, Math.PI / 2 - (Math.PI / 2 - 0.12) * open); g.add(a); add(a, new T.CylinderGeometry(0.0011, 0.0019, 0.062, 12), M.graphite, [0, 0.031, 0]); add(a, new T.CylinderGeometry(0.0022, 0.0022, 0.009, 14), M.pink, [0, 0.064, 0]); }
  if (fil) {
    // A flat reel under the belly, between the legs. The fibre leaves it backwards
    const r = code === "F10" ? 0.0525 : 0.031, h = 0.0155, y = -0.0235; add(g, new T.CylinderGeometry(0.014, 0.018, 0.007, 32), M.graphite, [0, -0.013, 0]); add(g, new T.CylinderGeometry(r - 0.002, r - 0.002, h, 64), M.fibre, [0, y, 0]); for (const s of [1, -1]) add(g, new T.CylinderGeometry(r, r, 0.0014, 64), M.graphite, [0, y + (s * h) / 2, 0]); add(g, new T.TorusGeometry(r, 0.0006, 8, 72), M.cyan, [0, y - h / 2, 0], [Math.PI / 2, 0, 0]);
    add(g, new T.CylinderGeometry(0.0016, 0.0026, 0.016, 14), M.metal, [-r - 0.006, y, 0], [0, 0, Math.PI / 2]);
    if (open > 0.5 && !far) { const c = new T.CatmullRomCurve3([[-r - 0.013, y, 0], [-0.1, -0.036, 0.008], [-0.2, -0.055, -0.012], [-0.32, -0.045, 0.02]].map((p) => new T.Vector3(...(p as [number, number, number])))); add(g, new T.TubeGeometry(c, 60, 0.0006, 6), M.cyan); }
  }
  return out;
}

/** The Branca: it stands at the way in, holds the end of the fibres and carries its two Fils down. */
export function branca(far = false) {
  const g = new T.Group();
  add(g, new T.CylinderGeometry(0.115, 0.135, 0.13, 6), M.skin, [0, 0.13, 0]); add(g, new T.CylinderGeometry(0.137, 0.12, 0.035, 6), M.graphite, [0, 0.055, 0]); add(g, new T.CylinderGeometry(0.128, 0.13, 0.008, 6), M.violet, [0, 0.105, 0]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.52, leg = new T.Group(); leg.rotation.y = a; g.add(leg); add(leg, new T.BoxGeometry(0.17, 0.01, 0.018), M.carbon, [0.17, 0.045, 0], [0, 0, -0.42]); add(leg, new T.SphereGeometry(0.013, 14, 10), M.graphite, [0.248, 0.012, 0]); }
  add(g, new T.CylinderGeometry(0.004, 0.006, 0.42, 14), M.metal, [0, 0.4, 0]); add(g, new T.CylinderGeometry(0.011, 0.011, 0.075, 18), M.graphite, [0, 0.64, 0]); add(g, new T.SphereGeometry(0.009, 14, 10), M.violet, [0, 0.685, 0]);
  for (const s of [1, -1]) { add(g, new T.BoxGeometry(0.2, 0.008, 0.012), M.carbon, [0, 0.235, 0.17 * s]); add(g, new T.BoxGeometry(0.012, 0.008, 0.12), M.carbon, [0, 0.215, 0.12 * s], [-s * 0.35, 0, 0]); const f = mini(s > 0 ? "F3" : "F10", 1, far); f.position.set(0, 0.268, 0.17 * s); f.traverse((x) => { if (x instanceof T.Mesh && x.geometry instanceof T.TubeGeometry) x.visible = false; }); g.add(f); add(g, new T.TorusGeometry(0.012, 0.004, 10, 24), M.cyan, [-0.11, 0.13, 0.04 * s], [0, Math.PI / 2, 0]); }
  return g;
}
/** How high the body of a Duc 40 stands over the ground, and its three wheels. In flight they are inside. */
export const STAND = 0.495;
export function gear() {
  const g = new T.Group();
  for (const [x, z] of [[0.7, 0], [-0.34, 0.6], [-0.34, -0.6]]) { const leg = new T.Group(), y = skin(x, z, false) + 0.02, wheel = 0.062, long = STAND + y - wheel; leg.position.set(x, y, z); g.add(leg); add(leg, new T.CylinderGeometry(0.014, 0.018, long, 14), M.metal, [0, -long / 2, 0]); add(leg, new T.CylinderGeometry(wheel, wheel, 0.045, 28), M.carbon, [0, -long, 0], [Math.PI / 2, 0, 0]); add(leg, new T.CylinderGeometry(0.03, 0.03, 0.05, 20), M.graphite, [0, -long, 0], [Math.PI / 2, 0, 0]); }
  return g;
}
/** The cassette: 36 cells in one piece, the whole bay of a Duc 40. The minis stand nose down, and one shows how it goes in. */
export function cassette(raised = true) {
  const g = new T.Group(), px = 0.092, pz = 0.086, W = 6 * px, D = 6 * pz, H = 0.15, o = new T.Object3D(), cells = Array.from({ length: 36 }, (_, i) => [((i % 6) - 2.5) * px, (Math.floor(i / 6) - 2.5) * pz, raised && i === 32 ? 0.17 : 0]);
  for (let i = 0; i < 7; i++) { const edge = i === 0 || i === 6; add(g, new T.BoxGeometry(edge ? 0.006 : 0.002, H, D), edge ? M.skin : M.graphite, [(i - 3) * px, H / 2, 0]); add(g, new T.BoxGeometry(W, H, edge ? 0.006 : 0.002), edge ? M.skin : M.graphite, [0, H / 2, (i - 3) * pz]); }
  for (const s of [1, -1]) {
    add(g, new T.BoxGeometry(W + 0.022, 0.012, 0.014), M.graphite, [0, H - 0.004, (D / 2 + 0.006) * s]); add(g, new T.BoxGeometry(0.014, 0.012, D + 0.022), M.graphite, [(W / 2 + 0.006) * s, H - 0.004, 0]); add(g, new T.BoxGeometry(W * 0.5, 0.004, 0.003), M.violet, [0, 0.035, (D / 2 + 0.004) * s]);
    // Handles for two people, and the contacts that charge it
    for (const t of [1, -1]) add(g, new T.BoxGeometry(0.034, 0.012, 0.012), M.graphite, [(W / 2 + 0.018) * s, 0.085, 0.07 * t]); add(g, new T.CylinderGeometry(0.009, 0.009, 0.15, 18), M.metal, [(W / 2 + 0.034) * s, 0.085, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) add(g, new T.BoxGeometry(0.012, 0.02, 0.003), M.gold, [(i - 1.5) * 0.02 + 0.19, 0.075, (D / 2 + 0.004) * s]);
  }
  const m = mini("XS", 0, true); m.updateMatrixWorld(true);
  m.traverse((x) => { if (!(x instanceof T.Mesh)) return; const q = new T.InstancedMesh(x.geometry, x.material, 36); q.name = "load"; cells.forEach(([cx, cz, up], i) => { o.position.set(cx - 0.018, 0.085 + up, cz); o.rotation.set(0, 0, -Math.PI / 2); o.updateMatrix(); q.setMatrixAt(i, o.matrix.clone().multiply(x.matrixWorld)); }); g.add(q); });
  return g;
}
export const model = (code: string, open = 1) => (code === "C" ? cassette() : code === "D40" ? duc(false, open) : code === "D240" ? duc(true, open) : code === "B" ? branca() : mini(code, open));
