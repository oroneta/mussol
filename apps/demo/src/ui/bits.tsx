import type { Find, Phase, State } from "@mussol/engine";
import type { MiniView } from "../protocol";
import { pct, pickFind, pickMini } from "../store";
import { Icon } from "./Icon";
export const PHASE: Record<Phase, string> = { ready: "Ready", survey: "Survey", release: "Release", search: "Search", return: "Return", recovery: "Recovery", done: "Complete" };
export const STATE: Record<State, string> = { cell: "On board", falling: "Unfolding", exploring: "Exploring", carrying: "Bringing its map", posting: "Going to a post", post: "Radio post", returning: "Coming back", home: "Back", down: "Down" };
export const isUp = (m: MiniView) => !["cell", "home", "down"].includes(m.state);
export const isOut = (m: MiniView) => !["cell", "home"].includes(m.state);
export const tone = (m: MiniView) => (m.state === "down" ? "bad" : isUp(m) && !m.linked && m.state !== "falling" ? "warn" : "");
export const KIND: Record<string, string> = { XS: "Scout", XT: "Thermal", XL: "Lidar", XR: "Relay", F3: "Fil 300", F10: "Fil 1000" };
export const linkOf = (m: MiniView) => (!isOut(m) ? "–" : m.fibreOk && m.branca >= 0 ? `Fibre, ${Math.round(m.fibre)} m` : m.linked ? `Radio, ${m.hops} ${m.hops === 1 ? "hop" : "hops"}` : m.state === "falling" ? "–" : "Alone, it keeps its map");
export const Battery = ({ v }: { v: number }) => <span className={`battery ${v < 0.2 ? "bad" : v < 0.4 ? "warn" : ""}`}><i><b style={{ width: pct(v) }} /></i>{pct(v)}</span>;
/** A mini from above. With fibre, it has its line. */
export const Glyph = ({ code, size = 26 }: { code: string; size?: number }) => { const c = code[0] === "F" ? "#19e3f5" : code === "XT" ? "#ffb547" : code === "XR" ? "#e667b5" : "#fff"; return <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.5" aria-hidden="true"><path d="M8 8 5.500 5.500M16 8l2.500-2.500M8 14l-2.500 2.500M16 14l2.500 2.500" /><circle cx="5" cy="5" r="3" /><circle cx="19" cy="5" r="3" /><circle cx="5" cy="17" r="3" /><circle cx="19" cy="17" r="3" /><rect x="9" y="6" width="6" height="10" rx="2.500" fill={c} stroke="none" />{code[0] === "F" && <path d="M12 16v2.500c0 2 2 2 2 4" />}</svg>; };
export const MiniLine = ({ m }: { m: MiniView }) => <button type="button" className="line" onClick={() => pickMini(m.id)}><Glyph code={m.code} /><span><strong>{m.name}</strong><small className={tone(m)}>{STATE[m.state]} · {m.place}</small></span><Battery v={m.battery} /></button>;
export const Verdict = ({ f }: { f: Find }) => (f.verdict === "person" ? <span className="pill ok">Person</span> : f.verdict === "nothing" ? <span className="pill">Not a person</span> : <span className="pill warn">To decide</span>);
export const FindLine = ({ f }: { f: Find }) => <button type="button" className="line" onClick={() => pickFind(f.id)}><span className={`mark ${f.verdict}`}><Icon name="user" size={16} /></span><span><strong>{f.place}</strong><small>Possible person · {pct(f.confidence)}</small></span><Verdict f={f} /></button>;
