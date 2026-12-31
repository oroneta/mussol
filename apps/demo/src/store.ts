import { useSyncExternalStore } from "react";
import type { SiteId, Vec } from "@mussol/engine";
import type { FromWorker, SiteInfo, Snap, ToWorker } from "./protocol";

export interface Look { points: boolean; links: boolean; fibre: boolean; names: boolean; cut: number | null }
export interface AppState { site: SiteInfo | null; snap: Snap | null; mini: number | null; find: number | null; way: Vec[]; look: Look; speed: number; asked: { site: SiteId; fibre: boolean }; page: string }
const pageNow = () => location.hash.replace(/^#\//, "") || "operations";
let state: AppState = { site: null, snap: null, mini: null, find: null, way: [], look: { points: true, links: true, fibre: true, names: true, cut: null }, speed: 4, asked: { site: "district", fibre: true }, page: pageNow() };
const heard = new Set<() => void>();
export const get = () => state;
export function set(x: Partial<AppState>) { state = { ...state, ...x }; for (const f of heard) f(); }
export const useApp = <T,>(pick: (s: AppState) => T): T => useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, () => pick(state));
addEventListener("hashchange", () => set({ page: pageNow() }));

/** What the 3D view needs, without passing through React. */
export const feed = { voxels: new Set<(at: Int32Array | null) => void>(), lines: new Set<(l: Extract<FromWorker, { kind: "lines" }>["lines"]) => void>(), known: [] as Int32Array[] };
const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
export const send = (x: ToWorker) => worker.postMessage(x);
worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
  if (data.kind === "site") { feed.known = []; for (const f of feed.voxels) f(null); set({ site: data.site, mini: null, find: null, way: [] }); }
  else if (data.kind === "voxels") { feed.known.push(data.at); for (const f of feed.voxels) f(data.at); }
  else if (data.kind === "lines") for (const f of feed.lines) f(data.lines);
  else if (data.kind === "way") { if (state.find === data.id) set({ way: data.at }); }
  else set({ snap: data.snap });
};
let seed = 7;
export function newMission(x: Partial<AppState["asked"]> = {}, start = true) { const asked = { ...state.asked, ...x }; const speed = state.speed || 4; set({ asked, speed, look: { ...state.look, cut: null } }); send({ kind: "new", ...asked, seed, start, speed }); }
export const otherSeed = () => { seed = 1 + ((seed * 31 + 11) % 97); newMission(); };
export const setSpeed = (value: number) => { set({ speed: value }); send({ kind: "speed", value }); };
export const pickMini = (id: number | null) => set({ mini: id, find: null, way: [] });
export const pickFind = (id: number | null) => { set({ find: id, mini: null, way: [] }); if (id !== null) send({ kind: "way", id }); };
export const go = (page: string) => { location.hash = `#/${page}`; };
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Rounded down: 100% means all of it. */
export const pct = (v: number, n = 0) => { const k = 10 ** n; return `${(Math.floor(v * 100 * k + 1e-9) / k).toFixed(n)}%`; };
