import * as T from "three";
/** The aircraft of Mussol, in metres, drawn by code. X forward, Y up. Concept shapes, with the sizes of spec/fleet.json. */
const mat = (color: number, rough = 0.5, metal = 0.1, more: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
const M = {
  light: mat(0xd9dbe3, 0.42), graphite: mat(0x24242b, 0.55, 0.2), dark: mat(0x0d0d12, 0.35, 0.3), glass: mat(0x05060a, 0.08, 0.6), metal: mat(0x8d93a3, 0.3, 0.85), carbon: mat(0x17171c, 0.6, 0.3),
  violet: mat(0x664eff, 0.4, 0, { emissive: 0x664eff, emissiveIntensity: 1.4 }), cyan: mat(0x00c2d7, 0.35, 0, { emissive: 0x00c2d7, emissiveIntensity: 0.7 }), amber: mat(0xffb547, 0.4, 0, { emissive: 0xffb547, emissiveIntensity: 0.5 }), blade: mat(0x3a3a44, 0.5, 0.1, { transparent: true, opacity: 0.92, side: T.DoubleSide }),
};
const add = (g: T.Object3D, geo: T.BufferGeometry, m: T.Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0]) => { const x = new T.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); g.add(x); return x; };

/** A body through sections: [x, half width, up, down, height of the middle, squareness]. */
function loft(sections: [number, number, number, number, number, number][], n = 40) {
  const pos: number[] = [], idx: number[] = [];
  for (const [x, w, up, down, y, q] of sections) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / q; pos.push(x, y + Math.sign(s) * Math.abs(s) ** e * (s > 0 ? up : down), Math.sign(c) * Math.abs(c) ** e * w); }
  for (let k = 0; k < sections.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A wing through stations: [z, x of the leading edge, x of the trailing edge, y, thickness]. */
function wing(st: [number, number, number, number, number][]) {
  const m = 14, pos: number[] = [], idx: number[] = [], shape = (u: number) => 2.6 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) * 1.9;
  for (const [z, le, te, y, t] of st) for (let i = 0; i <= 2 * m; i++) { const up = i <= m, u = (1 - Math.cos(((up ? i : 2 * m - i) / m) * Math.PI)) / 2; pos.push(le + (te - le) * u, y + (up ? 1 : -0.7) * shape(u) * t, z); }
  const n = 2 * m + 1; for (let k = 0; k < st.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const last = (st.length - 1) * n; for (let i = 1; i < n - 2; i++) idx.push(last, last + i, last + i + 1);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const both = (m: T.Material) => { const c = m.clone(); c.side = T.DoubleSide; return c; };

/** The carrier: a cranked delta with the intake on its back and the belly full of cells. */
export function duc(big = false) {
  const g = new T.Group(), L = both(M.light), G = both(M.graphite);
  add(g, loft([[1.72, 0.01, 0.01, 0.01, -0.02, 2], [1.5, 0.1, 0.07, 0.06, -0.01, 2], [1.1, 0.21, 0.15, 0.13, 0.01, 2.1], [0.6, 0.34, 0.22, 0.19, 0.02, 2.4], [0.1, 0.42, 0.25, 0.23, 0.02, 2.9], [-0.7, 0.42, 0.24, 0.23, 0.02, 3], [-1.15, 0.33, 0.2, 0.15, 0.04, 2.5], [-1.5, 0.17, 0.14, 0.11, 0.06, 2]]), L);
  for (const s of [1, -1]) {
    add(g, wing([[0.3 * s, 0.95, -1.2, 0.02, 0.11], [0.7 * s, 0.32, -1.18, 0.02, 0.075], [1.2 * s, -0.3, -1.08, 0.035, 0.042], [1.9 * s, -0.92, -1.3, 0.07, 0.016]]), L);
    add(g, wing([[0.28 * s, -0.95, -1.5, 0.14, 0.035], [0.43 * s, -1.17, -1.58, 0.4, 0.022], [0.53 * s, -1.36, -1.62, 0.58, 0.01]]), G);
    add(g, new T.BoxGeometry(0.78, 0.01, 0.012), M.violet, [0.012, 0.03, 0.952 * s], [0, s * 0.679, 0]);
    add(g, new T.SphereGeometry(0.018, 12, 8), s > 0 ? M.cyan : M.amber, [-1.1, 0.075, 1.9 * s]);
    // The two eyes of the owl
    add(g, new T.SphereGeometry(0.052, 24, 16), M.glass, [1.36, 0.03, 0.115 * s]); add(g, new T.TorusGeometry(0.052, 0.007, 10, 32), M.violet, [1.385, 0.032, 0.125 * s], [0, Math.PI / 2 - s * 0.5, 0]);
  }
  add(g, loft([[0.52, 0.17, 0.1, 0.02, 0.24, 2.4], [0.1, 0.2, 0.13, 0.05, 0.22, 2.4], [-0.6, 0.18, 0.11, 0.05, 0.2, 2.2], [-1.2, 0.13, 0.08, 0.05, 0.13, 2]]), G); add(g, new T.CircleGeometry(0.13, 28), M.dark, [0.525, 0.275, 0], [0, Math.PI / 2, 0]).scale.set(1.2, 0.55, 1);
  add(g, new T.CylinderGeometry(0.105, 0.125, 0.18, 32, 1, true), both(M.metal), [-1.52, 0.06, 0], [0, 0, Math.PI / 2]); add(g, new T.CircleGeometry(0.1, 28), M.amber, [-1.5, 0.06, 0], [0, -Math.PI / 2, 0]);
  // The bays: 6 x 6 cells of 8 cm that open downwards. Duc 40 has one, and Duc 240, which is drawn at the same size, has six
  const n = 6, y = -0.222, k = big ? 0.47 : 1, pitch = 0.105 * k, side = n * pitch + 0.02 * k, bays = big ? [-0.62, -0.3, 0.02].flatMap((x) => [[x, 0.158], [x, -0.158]]) : [[-0.3, 0]], many = n * n * bays.length;
  add(g, big ? new T.BoxGeometry(1, 0.05, 0.68) : new T.BoxGeometry(side + 0.05, 0.05, side + 0.05), G, [-0.3, y + 0.012, 0]);
  const rings = new T.InstancedMesh(new T.TorusGeometry(0.043 * k, 0.0055 * k, 8, big ? 16 : 28), M.violet, many), holes = new T.InstancedMesh(new T.CylinderGeometry(0.041 * k, 0.041 * k, 0.012, big ? 14 : 24), M.dark, many), noses = new T.InstancedMesh(new T.SphereGeometry(0.026 * k, 12, 8), M.metal, many), o = new T.Object3D();
  bays.forEach(([bx, bz], b) => { for (let i = 0; i < n * n; i++) { const j = b * n * n + i, x = bx + ((i % n) - (n - 1) / 2) * pitch, z = bz + (Math.floor(i / n) - (n - 1) / 2) * pitch; o.rotation.set(Math.PI / 2, 0, 0); o.position.set(x, y - 0.016, z); o.updateMatrix(); rings.setMatrixAt(j, o.matrix); o.rotation.set(0, 0, 0); o.updateMatrix(); holes.setMatrixAt(j, o.matrix); o.position.y = y - 0.006; o.scale.set(1, 0.6, 1); o.updateMatrix(); noses.setMatrixAt(j, o.matrix); o.scale.set(1, 1, 1); } });
  noses.name = "noses"; g.add(rings, holes, noses);
  return g;
}

/** A mini. `open` goes from 0, folded for its cell, to 1. */
export function mini(code: string, open = 1) {
  const g = new T.Group(), fil = code[0] === "F", accent = fil ? M.cyan : code === "XT" ? M.amber : M.violet;
  add(g, loft([[0.088, 0.012, 0.012, 0.012, 0, 2.2], [0.08, 0.026, 0.021, 0.02, 0, 2.6], [0.05, 0.033, 0.027, 0.024, 0.001, 2.8], [-0.03, 0.032, 0.027, 0.024, 0.001, 2.8], [-0.07, 0.025, 0.021, 0.02, 0, 2.6], [-0.088, 0.01, 0.01, 0.01, 0, 2.2]], 32), M.light);
  add(g, loft([[0.092, 0.018, 0.013, 0.014, 0, 2.6], [0.084, 0.029, 0.023, 0.022, 0, 2.8], [0.056, 0.0345, 0.0285, 0.0255, 0.001, 2.9]], 32), M.graphite);
  add(g, new T.BoxGeometry(0.0025, 0.0035, 0.06), accent, [0.052, 0.0285, 0]);
  for (const s of [1, -1]) { add(g, new T.CylinderGeometry(0.0125, 0.0125, 0.008, 28), M.dark, [0.09, 0.001, 0.0145 * s], [0, 0, Math.PI / 2]); add(g, new T.SphereGeometry(0.0088, 20, 14), M.glass, [0.0915, 0.001, 0.0145 * s]); add(g, new T.TorusGeometry(0.0115, 0.0011, 8, 28), accent, [0.0945, 0.001, 0.0145 * s], [0, Math.PI / 2, 0]); }
  const arm = 0.098, half = 0.0508;
  for (const [x, s, k] of [[0.045, 1, 0], [0.045, -1, 1], [-0.045, 1, 2], [-0.045, -1, 3]] as const) {
    // Folded, an arm lies along the body. Open, it points to its corner
    const front = x > 0 ? 1 : -1, a = T.MathUtils.lerp(front > 0 ? Math.PI : 0, front > 0 ? Math.PI * 0.26 : Math.PI * 0.74, open), p = new T.Group(); p.position.set(x, front > 0 ? 0.015 : -0.004, 0.029 * s); p.rotation.y = -s * a; g.add(p);
    add(p, new T.BoxGeometry(arm, 0.006, 0.0085), M.carbon, [arm / 2, 0, 0]); add(p, new T.CylinderGeometry(0.0085, 0.0085, 0.013, 24), M.metal, [arm, 0.0075, 0]); add(p, new T.CylinderGeometry(0.003, 0.003, 0.024, 10), M.graphite, [arm, -0.013, 0]);
    const prop = new T.Group(); prop.name = "prop"; prop.userData.turn = k === 0 || k === 3 ? 1 : -1; prop.position.set(arm, 0.0155, 0); p.add(prop);
    for (const b of [0, Math.PI]) { const blade = new T.Shape(); blade.moveTo(0, -0.002); blade.quadraticCurveTo(half * 0.35, -0.0085, half, -0.0018); blade.lineTo(half, 0.0018); blade.quadraticCurveTo(half * 0.4, 0.004, 0, 0.002); const w = new T.Group(); w.rotation.y = T.MathUtils.lerp(b ? Math.PI * 0.98 : Math.PI, b, open); w.add(new T.Mesh(new T.ShapeGeometry(blade), M.blade)); (w.children[0] as T.Mesh).rotation.x = -Math.PI / 2 + 0.2; prop.add(w); }
    add(prop, new T.CylinderGeometry(0.004, 0.004, 0.004, 14), M.graphite);
  }
  if (code === "XL") { add(g, new T.CylinderGeometry(0.019, 0.021, 0.013, 32), M.graphite, [0.012, 0.035, 0]); add(g, new T.CylinderGeometry(0.0178, 0.0178, 0.011, 32), M.glass, [0.012, 0.046, 0]); add(g, new T.CylinderGeometry(0.018, 0.018, 0.003, 32), M.violet, [0.012, 0.053, 0]); }
  if (code === "XT") { add(g, new T.BoxGeometry(0.016, 0.014, 0.019), M.graphite, [0.075, -0.03, 0]); add(g, new T.CylinderGeometry(0.006, 0.006, 0.004, 24), M.amber, [0.084, -0.03, 0], [0, 0, Math.PI / 2]); }
  if (code === "XR") for (const s of [1, -1]) { add(g, new T.CylinderGeometry(0.0016, 0.0016, 0.085, 10), M.metal, [-0.055, 0.066, 0.014 * s], [s * 0.25 * open, 0, 0]); add(g, new T.SphereGeometry(0.0032, 12, 8), M.violet, [-0.055, 0.107, 0.014 * s + 0.0105 * s * open]); }
  if (fil) {
    const r = code === "F10" ? 0.027 : 0.02, w = code === "F10" ? 0.044 : 0.032;
    add(g, new T.CylinderGeometry(r, r, w, 40), M.cyan, [-0.06, -0.036, 0], [Math.PI / 2, 0, 0]); for (const s of [1, -1]) add(g, new T.CylinderGeometry(r + 0.005, r + 0.005, 0.003, 40), M.graphite, [-0.06, -0.036, (w / 2 + 0.0015) * s], [Math.PI / 2, 0, 0]);
    add(g, new T.CylinderGeometry(0.0025, 0.004, 0.02, 14), M.metal, [-0.06 - r - 0.008, -0.045, 0], [0, 0, Math.PI / 2 - 0.35]);
    if (open > 0.5) { const c = new T.CatmullRomCurve3([[-0.075 - r, -0.05, 0], [-0.17, -0.075, 0.012], [-0.3, -0.085, -0.015], [-0.46, -0.07, 0.02]].map((p) => new T.Vector3(...(p as [number, number, number])))); add(g, new T.TubeGeometry(c, 60, 0.0007, 6), M.cyan); }
  }
  return g;
}

/** The Branca: it stands at the way in, holds the end of the fibres and carries its two Fils down. */
export function branca() {
  const g = new T.Group();
  add(g, new T.CylinderGeometry(0.115, 0.135, 0.13, 6), M.light, [0, 0.13, 0]); add(g, new T.CylinderGeometry(0.137, 0.12, 0.035, 6), M.graphite, [0, 0.055, 0]); add(g, new T.CylinderGeometry(0.128, 0.13, 0.008, 6), M.violet, [0, 0.105, 0]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.52, leg = new T.Group(); leg.rotation.y = a; g.add(leg); add(leg, new T.BoxGeometry(0.17, 0.01, 0.018), M.carbon, [0.17, 0.045, 0], [0, 0, -0.42]); add(leg, new T.SphereGeometry(0.013, 14, 10), M.graphite, [0.248, 0.012, 0]); }
  add(g, new T.CylinderGeometry(0.004, 0.006, 0.42, 14), M.metal, [0, 0.4, 0]); add(g, new T.CylinderGeometry(0.011, 0.011, 0.075, 18), M.graphite, [0, 0.64, 0]); add(g, new T.SphereGeometry(0.009, 14, 10), M.violet, [0, 0.685, 0]);
  for (const s of [1, -1]) { add(g, new T.BoxGeometry(0.2, 0.008, 0.012), M.carbon, [0, 0.235, 0.17 * s]); add(g, new T.BoxGeometry(0.012, 0.008, 0.12), M.carbon, [0, 0.215, 0.12 * s], [s * 0.35, 0, 0]); const f = mini(s > 0 ? "F3" : "F10", 1); f.position.set(0, 0.305, 0.17 * s); f.traverse((x) => { if (x instanceof T.Mesh && x.geometry instanceof T.TubeGeometry) x.visible = false; }); g.add(f); add(g, new T.TorusGeometry(0.012, 0.004, 10, 24), M.cyan, [-0.128, 0.13, 0.04 * s], [0, Math.PI / 2, 0]); }
  return g;
}
export const model = (code: string, open = 1) => (code === "D40" ? duc() : code === "D240" ? duc(true) : code === "B" ? branca() : mini(code, open));
