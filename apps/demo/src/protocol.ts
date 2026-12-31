import type { Event, Find, Phase, Recovery, SiteId, State, Vec, World } from "@mussol/engine";
export interface SiteInfo { id: SiteId; name: string; brief: string; nx: number; ny: number; nz: number; ground: number; rally: Vec; anchors: Vec[]; places: World["places"]; fibre: boolean; runway: { from: Vec; to: Vec; stop: Vec } }
export interface MiniView { id: number; code: string; name: string; state: State; p: Vec; battery: number; linked: boolean; hops: number; via: number; fibre: number; fibreOk: boolean; voxels: number; packed: boolean; heard: number; place: string; branca: number }
export interface Snap {
  t: number; phase: Phase; speed: number; coverage: number; volume: number; jammed: boolean; recovery: Recovery | null;
  carrier: { p: Vec; heading: number; bank: number; on: boolean; gone: boolean }; minis: MiniView[]; brancas: { id: number; p: Vec; state: string; docked: number }[];
  finds: Find[]; events: Event[]; levels: { z: number; known: number; total: number }[]; history: { t: number; coverage: number; linked: number; air: number }[];
}
export type ToWorker =
  | { kind: "new"; site: SiteId; fibre: boolean; seed: number; start: boolean; speed: number }
  | { kind: "start" } | { kind: "speed"; value: number } | { kind: "recall" } | { kind: "recallOne"; id: number } | { kind: "cut"; id?: number } | { kind: "jam"; on: boolean } | { kind: "lose"; n: number } | { kind: "shock" }
  | { kind: "decide"; id: number; verdict: Find["verdict"] } | { kind: "way"; id: number };
export type FromWorker = { kind: "site"; site: SiteInfo } | { kind: "voxels"; at: Int32Array } | { kind: "snap"; snap: Snap } | { kind: "lines"; lines: { id: number; ok: boolean; at: Float32Array }[] } | { kind: "way"; id: number; at: Vec[] };
