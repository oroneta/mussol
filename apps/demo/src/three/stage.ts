import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { SiteInfo, Snap } from "../protocol";
import type { Look } from "../store";
import { duc, branca, cassette, gear, mini, STAND } from "./models";

const PER = 5, MAX = 130_000 * PER;
export type View = "whole" | "above" | "side" | "duc" | "runway";
export interface Mark { id: string; x: number; y: number; shown: boolean }
/** The ship is drawn larger than it is, and the cassette grows with it. */
const SHIP = 5.2, BOX = (SHIP * 5.2) / 4.4;
/** Everything that is drawn in 3D: the map that grows, the minis, their links and the carrier. */
export class Stage {
  renderer: T.WebGLRenderer; scene = new T.Scene(); camera = new T.PerspectiveCamera(46, 1, 0.5, 2500); eye = new T.PerspectiveCamera(84, 16 / 9, 0.3, 300); controls: OrbitControls;
  site: SiteInfo | null = null; snap: Snap | null = null; picked: number | null = null; eyeOut: HTMLCanvasElement | null = null; onMarks: (m: Mark[]) => void = () => {}; onPick: (id: number | null) => void = () => {};
  private marks: { id: string; p: T.Vector3 }[] = []; private count = 0; private pos = new Float32Array(MAX * 3); private born = new Float32Array(MAX); private cloud: T.Points; private uniforms = { time: { value: 0 }, cut: { value: 999 }, low: { value: -14 }, high: { value: 22 }, size: { value: 1 }, solid: { value: 0 } };
  private ship = duc(false, 1, true); private wheels = gear(); private doors: T.Object3D[] = []; private cells: T.Object3D | null = null; private wide = 0; private moved = false; private field: T.Group | null = null; private kit: { pack: T.Group; out: T.Group; full: T.Group } | null = null; private boxes: T.Group[] = []; private bodies = new Map<string, T.InstancedMesh>(); private halo: T.Points; private links: T.LineSegments; private ring: T.Mesh; private fibres = new T.Group(); private way: T.Mesh | null = null; private grid: T.Object3D | null = null;
  private seen = new Map<number, { p: T.Vector3; h: number }>(); private sizes = new ResizeObserver(() => this.resize()); private frame = 0; private clock = new T.Clock(); private flight: { from: T.Vector3; to: T.Vector3; a: T.Vector3; b: T.Vector3; u: number } | null = null; private view: View = "whole"; private down = { x: 0, y: 0 }; private eyeAt = 0;
  private box: HTMLElement;

  constructor(box: HTMLElement) {
    this.box = box; const r = (this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" })); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setClearColor(0x0c0b10); r.toneMapping = T.ACESFilmicToneMapping; box.append(r.domElement);
    r.domElement.setAttribute("role", "img"); r.domElement.setAttribute("aria-label", "Map of the site in three dimensions, growing as the minis explore");
    this.scene.fog = new T.Fog(0x0c0b10, 260, 760); const env = new T.PMREMGenerator(r); this.scene.environment = env.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55;
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(80, 160, 60); this.scene.add(sun);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("born", new T.BufferAttribute(this.born, 1).setUsage(T.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.cloud = new T.Points(g, new T.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: true,
      vertexShader: `attribute float born; uniform float time, cut, low, high, size, solid; varying vec3 c; varying float a;
        void main(){ vec4 v = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * v; float y = position.y;
          vec3 deep = vec3(.46,.33,1.), mid = vec3(.24,.30,.42), top = vec3(.10,.80,.88), roof = vec3(.86,.97,1.);
          c = y < -1.7 ? mix(vec3(.34,.30,.78), deep, clamp(y/low,0.,1.)) : mix(mid, top, smoothstep(0.,high*.62,y)); c = mix(c, roof, smoothstep(high*.62,high,y));
          float fresh = exp(-(time-born)*1.1); c = mix(c, vec3(1.), fresh*.85); a = y > cut ? 0. : clamp(1.25 - (-v.z)/620., .25, 1.);
          gl_PointSize = size * (1. + fresh*.8) * clamp(300. / -v.z, 1.1, 5.5); if (solid > 0.) { gl_PointSize = clamp(solid / -v.z, 1.5, 16.); c *= clamp(1.25 - (-v.z)/34., .12, 1.); a = 1.; } if (y > cut) gl_Position = vec4(2.,2.,2.,1.); }`,
      fragmentShader: `varying vec3 c; varying float a; void main(){ vec2 q = gl_PointCoord-.5; if (dot(q,q) > .25) discard; gl_FragColor = vec4(c, a); }` })); this.cloud.frustumCulled = false; this.scene.add(this.cloud);
    // Minis: a small aircraft, larger than life so that it can be found, with a dot that is always seen
    for (const code of ["XS", "XT", "XL", "XR", "F3", "F10"]) { const colour = code[0] === "F" ? 0x00c2d7 : code === "XT" ? 0xffb547 : code === "XR" ? 0xe667b5 : 0xffffff, m = new T.InstancedMesh(tiny(code), new T.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.45, roughness: 0.5 }), 40); m.count = 0; m.frustumCulled = false; this.bodies.set(code, m); this.scene.add(m); }
    const hg = new T.BufferGeometry(); hg.setAttribute("position", new T.BufferAttribute(new Float32Array(120), 3)); hg.setAttribute("color", new T.BufferAttribute(new Float32Array(120), 3)); this.halo = new T.Points(hg, new T.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, map: dot(), transparent: true, depthTest: false, depthWrite: false })); this.halo.frustumCulled = false; this.scene.add(this.halo);
    this.links = new T.LineSegments(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(41 * 6), 3)), new T.LineBasicMaterial({ color: 0x8b7bff, transparent: true, opacity: 0.4, depthWrite: false })); this.links.frustumCulled = false; this.scene.add(this.links, this.fibres);
    this.ring = new T.Mesh(new T.TorusGeometry(2.6, 0.16, 8, 48), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })); this.ring.visible = false; this.scene.add(this.ring); this.ship.scale.setScalar(SHIP); this.ship.add(this.wheels); this.ship.traverse((x) => { if (x.name === "door") this.doors.push(x); if (x.name === "cells") this.cells = x; }); this.scene.add(this.ship);
    this.controls = new OrbitControls(this.camera, r.domElement); Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, maxDistance: 520, minDistance: 6, zoomSpeed: 0.8 });
    this.controls.addEventListener("start", () => { this.moved = true; this.flight = null; if (this.view === "duc") this.view = "whole"; });
    r.domElement.addEventListener("pointerdown", (e) => { this.down = { x: e.clientX, y: e.clientY }; }); r.domElement.addEventListener("pointerup", (e) => { if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 5) this.pick(e); });
    this.sizes.observe(box); this.resize(); const loop = () => { this.frame = requestAnimationFrame(loop); this.draw(); }; loop();
  }
  at(p: ArrayLike<number>, out = new T.Vector3()) { const s = this.site!; return out.set(p[0] - s.nx / 2, p[2] - s.ground, s.ny / 2 - p[1]); }
  setSite(s: SiteInfo) {
    this.site = s; this.count = 0; this.cloud.geometry.setDrawRange(0, 0); this.seen.clear(); this.fibres.clear(); this.setWay([]); const top = Math.max(...s.places.map((p) => p.top)) - s.ground;
    this.uniforms.low.value = -s.ground; this.uniforms.high.value = Math.max(10, top); if (this.grid) this.scene.remove(this.grid); for (const b of this.boxes) this.scene.remove(b); this.clearRunway();
    const g = new T.Group(), grid = new T.GridHelper(400, 40, 0x2a2930, 0x1b1a21); grid.position.y = -s.ground - 0.5; g.add(grid);
    const edge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(s.nx, s.ground + top + 4, s.ny)), new T.LineBasicMaterial({ color: 0x37353f })); edge.position.y = (top + 4 - s.ground) / 2; g.add(edge); this.grid = g; this.scene.add(g);
    this.boxes = s.anchors.map(() => { const b = branca(true); b.scale.setScalar(6); b.visible = false; this.scene.add(b); return b; }); this.go("whole", true);
  }
  addVoxels(at: Int32Array) {
    const s = this.site!, now = this.uniforms.time.value, from = this.count;
    for (const i of at) { if (this.count + PER > MAX) break; const x = i % s.nx, y = Math.floor(i / s.nx) % s.ny, z = Math.floor(i / (s.nx * s.ny));
      for (let k = 0; k < PER; k++) { const n = this.count++; this.pos[n * 3] = x - s.nx / 2 + Math.random() - 0.5; this.pos[n * 3 + 1] = z - s.ground + Math.random() - 0.5; this.pos[n * 3 + 2] = s.ny / 2 - y + Math.random() - 0.5; this.born[n] = now + Math.random() * 0.3; } }
    const g = this.cloud.geometry; for (const [name, n] of [["position", 3], ["born", 1]] as const) { const b = g.getAttribute(name) as T.BufferAttribute; b.addUpdateRange(from * n, (this.count - from) * n); b.needsUpdate = true; } g.setDrawRange(0, this.count);
  }
  setLines(l: { id: number; ok: boolean; at: Float32Array }[]) {
    for (const x of this.fibres.children as T.Line[]) x.geometry.dispose(); this.fibres.clear(); if (!this.site) return;
    for (const { ok, at } of l) { const p = new Float32Array(at.length), v = new T.Vector3(); for (let i = 0; i < at.length; i += 3) { this.at([at[i], at[i + 1], at[i + 2]], v); v.toArray(p, i); } this.fibres.add(new T.Line(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(p, 3)), new T.LineBasicMaterial({ color: ok ? 0x19e3f5 : 0x5b6b7c, depthTest: false, transparent: true, opacity: ok ? 0.95 : 0.6 }))); }
  }
  setWay(p: ArrayLike<number>[]) {
    if (this.way) { this.scene.remove(this.way); this.way.geometry.dispose(); this.way = null; } if (p.length < 2 || !this.site) return;
    const pts = p.filter((_, i) => i % 3 === 0 || i === p.length - 1).map((x) => this.at(x)); this.way = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "centripetal"), pts.length * 3, 0.34, 6), new T.MeshBasicMaterial({ color: 0x01d58a, depthTest: false, transparent: true, opacity: 0.9 })); this.way.renderOrder = 5; this.scene.add(this.way);
  }
  setMarks(m: { id: string; p: ArrayLike<number> }[]) { if (this.site) this.marks = m.map((x) => ({ id: x.id, p: this.at(x.p) })); }
  setLook(l: Look) { this.cloud.visible = l.points; this.links.visible = l.links; this.fibres.visible = l.fibre; this.uniforms.cut.value = l.cut === null ? 999 : l.cut + 0.5; }
  update(s: Snap) { this.snap = s; }
  go(v: View, now = false) {
    this.view = v; this.moved = false; const s = this.site; if (!s || v === "duc") return; const far = Math.max(s.nx, s.ny) * Math.max(1, 1.25 / Math.max(0.55, this.camera.aspect));
    if (v === "runway") { const c = this.at(s.runway.stop); c.y += 3; return this.travel(c.clone().add(new T.Vector3(-34, 15, 34).multiplyScalar(Math.max(1, 1.3 / this.camera.aspect))), c, now); }
    const to = v === "above" ? new T.Vector3(0, far * 1.02, 1) : v === "side" ? new T.Vector3(0, far * 0.04, far * 1.0) : new T.Vector3(-far * 0.56, far * 0.52, far * 0.7); this.travel(to, new T.Vector3(0, v === "above" ? 0 : -2, 0), now);
  }
  look(p: ArrayLike<number>, far = 34) { this.moved = true; const c = this.at(p), d = this.camera.position.clone().sub(this.controls.target).normalize(); d.y = Math.max(0.45, d.y); this.view = "whole"; this.travel(c.clone().add(d.multiplyScalar(far)), c); }
  /** From the meeting point to a person: the whole way in the picture. */
  frameWay(p: ArrayLike<number>[]) { this.moved = true; const b = new T.Box3().setFromPoints(p.map((x) => this.at(x))), c = b.getCenter(new T.Vector3()), far = Math.max(48, b.getSize(new T.Vector3()).length() * 1.5) * Math.max(1, 1.2 / this.camera.aspect); this.view = "whole"; this.travel(c.clone().add(new T.Vector3(-0.42, 0.72, 0.56).multiplyScalar(far)), c); }
  private travel(to: T.Vector3, target: T.Vector3, now = false) { if (now || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.camera.position.copy(to); this.controls.target.copy(target); this.flight = null; } else this.flight = { from: this.camera.position.clone(), to, a: this.controls.target.clone(), b: target, u: 0 }; }
  zoom(k: number) { this.moved = true; this.camera.position.sub(this.controls.target).multiplyScalar(k).add(this.controls.target); }
  private pick(e: PointerEvent) {
    if (!this.snap || !this.site) return; const r = this.renderer.domElement.getBoundingClientRect(), v = new T.Vector3(); let best: number | null = null, near = 18;
    for (const m of this.snap.minis) { if (m.state === "cell" || m.state === "home") continue; this.at(m.p, v).project(this.camera); const d = Math.hypot(((v.x + 1) / 2) * r.width - (e.clientX - r.left), ((1 - v.y) / 2) * r.height - (e.clientY - r.top)); if (v.z < 1 && d < near) { near = d; best = m.id; } }
    if (best !== null) this.onPick(best);
  }
  /** The runway beside the site, and the three cassettes: the one that the team fills, the empty one and the charged one. */
  private showRunway() {
    const s = this.site!, { from, to } = s.runway, g = (this.field = new T.Group()), pos: number[] = [], born: number[] = [], now = this.uniforms.time.value, x0 = from[0] - 6, x1 = to[0] + 6, y0 = from[1] - 14;
    for (let i = 0; i < 26_000; i++) { const x = x0 + Math.random() * (x1 - x0), y = y0 + Math.random() * -y0; if (Math.abs(y - from[1]) < 7.5) continue; pos.push(x - s.nx / 2, -0.5 + Math.random() * 0.3, s.ny / 2 - y); born.push(now + Math.random() * 1.5); }
    const points = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)).setAttribute("born", new T.Float32BufferAttribute(born, 1)), this.cloud.material); points.frustumCulled = false; g.add(points);
    const a = this.at(from), b = this.at(to), long = b.x - a.x, mid = (a.x + b.x) / 2, flat = (w: number, d: number, x: number, z: number, y: number, c: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); g.add(m); };
    flat(long, 14, mid, a.z, -0.5, 0x1d1c24); for (const k of [1, -1]) flat(long, 0.35, mid, a.z + 6.4 * k, -0.42, 0x9d99b0); for (let x = a.x + 8; x < b.x - 6; x += 12) flat(6, 0.4, x + 3, a.z, -0.42, 0xd9d6e6); for (const x of [a.x + 2.5, b.x - 2.5]) for (let k = -2; k <= 2; k++) flat(3.5, 1.1, x, a.z + k * 2.3, -0.42, 0xd9d6e6);
    const box = (n: number) => { const c = cassette(false); c.scale.setScalar(BOX); c.traverse((x) => { if (x instanceof T.InstancedMesh) { x.count = n; x.frustumCulled = false; } }); g.add(c); return c; }; this.kit = { pack: box(0), out: box(0), full: box(36) };
    this.at([s.rally[0], s.rally[1] + 6, s.rally[2]], this.kit.pack.position).y = -0.5; this.scene.add(g);
  }
  private clearRunway() { if (this.field) { this.scene.remove(this.field); this.field.traverse((x) => { if (x instanceof T.Mesh || x instanceof T.Points) x.geometry.dispose(); }); } this.field = this.kit = null; }
  /** Doors, wheels and cassettes. A cassette goes down from the bay, back between the wheels and to one side. */
  private land(s: Snap, high: number, ease: number) {
    const r = s.recovery, swap = r?.step === "out" || r?.step === "in"; this.wide += ((s.phase === "release" || swap ? 1 : 0) - this.wide) * ease * 0.35; for (const d of this.doors) d.rotation.x = -d.userData.side * this.wide * 1.62;
    const legs = r && !s.carrier.gone ? T.MathUtils.clamp((45 - high) / 15, 0, 1) : 0; this.wheels.visible = legs > 0; for (const l of this.wheels.children) l.rotation.z = (1 - legs) * 1.5;
    if (!r) return; if (!this.field) { this.showRunway(); if (r.step === "landing" && this.view === "whole" && !this.moved && this.picked === null) this.go("runway"); } const { pack, out, full } = this.kit!, base = this.at(this.site!.runway.stop), part = (u: number, a: number, b: number) => { const k = T.MathUtils.clamp((u - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const put = (c: T.Group, u: number, side: number) => c.position.set(base.x + (-0.1 - 1.5 * part(u, 0.3, 0.7)) * SHIP, -0.5 + (STAND - 0.135) * SHIP * (1 - part(u, 0, 0.3)), base.z + side * 1.1 * part(u, 0.7, 1) * SHIP);
    const n = ["landing", "out", "in", "takeoff"].indexOf(r.step); pack.visible = r.toPack > 0; pack.traverse((x) => { if (x.name === "load") (x as T.InstancedMesh).count = r.packed; });
    out.visible = r.change && n > 0; const left = s.minis.filter((m) => m.state === "cell" && m.code[0] === "X").length; out.traverse((x) => { if (x.name === "load") (x as T.InstancedMesh).count = left; }); put(out, n === 1 ? r.u : 1, 1); full.visible = r.change && n < 3; put(full, n === 2 ? 1 - r.u : 1, -1); if (this.cells) this.cells.visible = !(n === 1 || n === 2);
  }
  private resize() { const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; if (w > 900) this.camera.setViewOffset(w, h, 170, 0, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); this.uniforms.size.value = (h / 900) * this.renderer.getPixelRatio() * 0.78; }
  private draw() {
    const real = this.clock.getDelta(), dt = Math.min(0.1, real), s = this.snap, site = this.site; this.uniforms.time.value += real; if (!s || !site || !this.box.clientWidth) return;
    const ease = 1 - Math.exp(-dt * 9), o = new T.Object3D(), v = new T.Vector3(), n: Record<string, number> = {}, hp = this.halo.geometry.getAttribute("position") as T.BufferAttribute, hc = this.halo.geometry.getAttribute("color") as T.BufferAttribute, c = new T.Color(); let k = 0, l = 0; const lp = this.links.geometry.getAttribute("position") as T.BufferAttribute; this.ring.visible = false;
    for (const m of s.minis) {
      if (m.state === "cell" || m.packed) continue; this.at(m.p, v); let e = this.seen.get(m.id); if (!e || e.p.distanceTo(v) > 25) { e = { p: v.clone(), h: e?.h ?? 0 }; this.seen.set(m.id, e); }
      const dx = v.x - e.p.x, dz = v.z - e.p.z; if (Math.hypot(dx, dz) > 0.08) { const want = Math.atan2(-dz, dx); e.h += Math.atan2(Math.sin(want - e.h), Math.cos(want - e.h)) * ease * 0.7; } e.p.lerp(v, ease);
      const i = (n[m.code] = (n[m.code] ?? -1) + 1), body = this.bodies.get(m.code)!, away = e.p.distanceTo(this.camera.position); o.position.copy(e.p); o.rotation.set(0, e.h, 0); o.scale.setScalar(T.MathUtils.clamp(away / 14, 3.2, 11)); o.updateMatrix(); body.setMatrixAt(i, o.matrix);
      c.set(m.state === "down" ? 0xf5535a : m.state === "home" ? 0x4a5160 : m.code[0] === "F" ? 0x19e3f5 : !m.linked && m.state !== "falling" ? 0xffb547 : m.state === "post" ? 0xe667b5 : 0xffffff); hp.setXYZ(k, e.p.x, e.p.y, e.p.z); hc.setXYZ(k++, c.r, c.g, c.b);
      if (m.linked && m.via !== -1 && l < 41) { const from = m.via === -100 ? this.ship.position : m.via <= -2 ? this.boxes[-2 - m.via]?.position : this.seen.get(m.via)?.p; if (from && !(m.via === -100 && m.id % 3)) { lp.setXYZ(l * 2, from.x, from.y, from.z); lp.setXYZ(l * 2 + 1, e.p.x, e.p.y, e.p.z); l++; } }
      if (m.id === this.picked) { this.ring.visible = true; this.ring.position.copy(e.p); this.ring.quaternion.copy(this.camera.quaternion); this.ring.scale.setScalar(away / 90 + 0.35); }
    }
    for (const [code, b] of this.bodies) { b.count = (n[code] ?? -1) + 1; b.instanceMatrix.needsUpdate = true; } this.halo.geometry.setDrawRange(0, k); hp.needsUpdate = hc.needsUpdate = true; this.links.geometry.setDrawRange(0, l * 2); lp.needsUpdate = true;
    this.ship.visible = !s.carrier.gone; this.at(s.carrier.p, v); const high = v.y; v.y += (STAND * SHIP - 0.5) * Math.max(0, 1 - high / 25); this.land(s, high, ease); if (this.ship.position.distanceTo(v) > 200) this.ship.position.copy(v); else this.ship.position.lerp(v, ease); this.ship.rotation.set(s.carrier.bank * -1, s.carrier.heading, 0, "YXZ");
    s.brancas.forEach((b, i) => { const g = this.boxes[i]; if (!g) return; g.visible = b.state !== "aboard"; this.at(b.p, v); v.y -= 0.5; g.position.copy(v); });
    if (this.flight) { const f = this.flight; f.u = Math.min(1, f.u + Math.min(real, 0.4) / 1.1); const u = f.u * f.u * (3 - 2 * f.u); this.camera.position.lerpVectors(f.from, f.to, u); this.controls.target.lerpVectors(f.a, f.b, u); if (f.u === 1) this.flight = null; }
    if (this.view === "runway" && !this.moved && !this.flight) this.controls.target.lerp(s.carrier.gone || !s.recovery ? this.at(site.runway.stop, v) : v.copy(this.ship.position), ease * 0.4); // like somebody beside the runway
    if (this.view === "duc") { const a = s.carrier.heading, b = this.ship.position; this.camera.position.lerp(v.set(b.x - Math.cos(a) * 58 + Math.sin(a) * 26, b.y + T.MathUtils.lerp(10, -13, Math.min(1, high / 45)), b.z + Math.sin(a) * 58 + Math.cos(a) * 26), ease * 0.6); this.controls.target.lerp(v.set(b.x + Math.cos(a) * 6, b.y - 5, b.z - Math.sin(a) * 6), ease); this.camera.lookAt(this.controls.target); } else this.controls.update();
    // What the picked mini has in front: the same map from its place, drawn first and copied to its card
    const me = this.picked === null ? null : this.seen.get(this.picked), now = performance.now();
    if (me && this.eyeOut?.isConnected && now - this.eyeAt > 90) {
      this.eyeAt = now; const out = this.eyeOut, w = out.width, h = out.height, q = this.renderer.getPixelRatio(), hide = [this.halo, this.ring, this.links, ...this.bodies.values()], was = hide.map((x) => x.visible), full = this.uniforms.cut.value; hide.forEach((x) => { x.visible = false; });
      this.eye.position.copy(me.p); this.eye.lookAt(me.p.x + Math.cos(me.h), me.p.y - 0.12, me.p.z - Math.sin(me.h)); this.uniforms.solid.value = 70; this.uniforms.cut.value = 999; this.renderer.setViewport(0, 0, w / q, h / q); this.renderer.setScissor(0, 0, w / q, h / q); this.renderer.setScissorTest(true); this.renderer.render(this.scene, this.eye);
      const el = this.renderer.domElement; out.getContext("2d")!.drawImage(el, 0, el.height - h, w, h, 0, 0, w, h); this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, this.box.clientWidth, this.box.clientHeight); hide.forEach((x, i) => { x.visible = was[i]; }); this.uniforms.solid.value = 0; this.uniforms.cut.value = full;
    }
    this.renderer.render(this.scene, this.camera);
    const W = this.box.clientWidth, H = this.box.clientHeight; this.onMarks(this.marks.map(({ id, p }) => { v.copy(p).project(this.camera); return { id, x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, shown: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; }));
  }
  stop() { cancelAnimationFrame(this.frame); this.sizes.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
function dot() { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!; g.fillStyle = "#0c0b10"; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(16, 16, 10, 0, 7); g.fill(); return new T.CanvasTexture(c); }
/** All the parts of a mini in one shape: forty of them cost six draws. */
function tiny(code: string) {
  const g = mini(code, 1, true), pos: number[] = []; g.updateMatrixWorld(true);
  g.traverse((x) => { if (!(x instanceof T.Mesh) || x.geometry instanceof T.TubeGeometry) return; const q = x.geometry.index ? x.geometry.toNonIndexed() : x.geometry.clone(); q.applyMatrix4(x.matrixWorld); pos.push(...q.getAttribute("position").array); });
  const out = new T.BufferGeometry(); out.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); out.computeVertexNormals(); return out;
}
