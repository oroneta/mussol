import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { model } from "./models";
/** One aircraft on its own, to turn around. */
export class Viewer {
  private r: T.WebGLRenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(32, 1, 0.01, 60); private c: OrbitControls; private body = new T.Group(); private f = 0; private see: ResizeObserver; private spin = 0; private box: HTMLElement; private radius = 1;
  constructor(box: HTMLElement) {
    this.box = box; const r = (this.r = new T.WebGLRenderer({ antialias: true, alpha: true })); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.ACESFilmicToneMapping; box.append(r.domElement); r.domElement.setAttribute("role", "img"); r.domElement.setAttribute("aria-label", "The aircraft in three dimensions. Drag to turn it");
    this.scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; this.scene.environmentIntensity = 0.62; for (const [x, y, z, k] of [[3, 5, 3, 2], [-4, 2, -4, 1.1], [1.5, -4, 2.5, 2.6]]) { const l = new T.DirectionalLight(0xffffff, k); l.position.set(x, y, z); this.scene.add(l); } this.scene.add(this.body);
    this.c = new OrbitControls(this.cam, r.domElement); Object.assign(this.c, { enableDamping: true, enablePan: false, autoRotate: !matchMedia("(prefers-reduced-motion: reduce)").matches, autoRotateSpeed: 0.8 }); this.c.addEventListener("start", () => { this.c.autoRotate = false; });
    const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }; this.see = new ResizeObserver(size); this.see.observe(box); size();
    const loop = () => { this.f = requestAnimationFrame(loop); this.body.traverse((x) => { if (x.name === "prop") x.rotation.y += x.userData.turn * this.spin; }); this.c.update(); r.render(this.scene, this.cam); }; loop();
  }
  show(code: string, open: number, from: "side" | "above" | "below" | null) {
    this.body.clear(); const m = model(code, open); this.body.add(m); this.spin = open > 0.99 && code !== "B" && code !== "C" ? 0.5 : 0;
    if (from) { const s = new T.Box3().setFromObject(code[0] === "F" ? model("XS", 1) : m).getBoundingSphere(new T.Sphere()); this.radius = s.radius; const d = (s.radius / Math.sin((this.cam.fov * Math.PI) / 360)) * Math.max(1, 1.15 / this.cam.aspect) * (from === "side" ? 0.98 : from === "below" ? 0.6 : 0.8), v = from === "below" ? new T.Vector3(0.7, -0.75, 0.75) : from === "above" ? new T.Vector3(0.62, 0.5, 0.72) : new T.Vector3(0.95, 0.5, 0.85); this.c.target.copy(s.center); this.cam.position.copy(s.center).add(v.normalize().multiplyScalar(d)); this.c.minDistance = this.radius * 1.4; this.c.maxDistance = this.radius * 9; this.cam.near = this.radius / 50; this.cam.updateProjectionMatrix(); }
  }
  stop() { cancelAnimationFrame(this.f); this.see.disconnect(); this.c.dispose(); this.r.dispose(); this.r.domElement.remove(); }
}
