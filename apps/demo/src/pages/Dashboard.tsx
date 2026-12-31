import { useLayoutEffect, useRef, useState } from "react";
import { clock, go, pct, useApp } from "../store";
import { FindLine, isUp, PHASE } from "../ui/bits";
import { Icon } from "../ui/Icon";
export function Dashboard() {
  const snap = useApp((s) => s.snap)!, site = useApp((s) => s.site)!, open = snap.finds.filter((f) => f.verdict === "open"), sure = snap.finds.filter((f) => f.verdict === "person").length, up = snap.minis.filter(isUp), linked = up.filter((m) => m.linked).length;
  return <div className="page"><div className="board">
    <Stat k="On the map" v={pct(snap.coverage)} s="of what can be reached" /><Stat k="People confirmed" v={String(sure)} s={`${open.length} to decide`} /><Stat k="In the air" v={String(up.length)} s={`of ${snap.minis.length} minis`} /><Stat k="With a link" v={up.length ? pct(linked / up.length) : "–"} s="by radio or fibre" />
    <section className="card welcome"><h2>{site.name}</h2><p>{site.brief}.</p><p className="quiet">{PHASE[snap.phase]} · {clock(snap.t)}</p><button type="button" className="primary" onClick={() => go("operations")}>Open the map<Icon name="arrow" size={16} /></button></section>
    <Growth /><Levels />
    <section className="card bay"><h2>Duc 40, seen from below</h2><p className="quiet">{snap.minis.filter((m) => m.state === "cell" && m.branca < 0).length} cells full of 36</p><div className="cells" role="img" aria-label="The 36 cells of the bay">{snap.minis.filter((m) => m.branca < 0).map((m) => <i key={m.id} className={m.state === "cell" ? "full" : ""} title={`${m.name}: ${m.state === "cell" ? "on board" : "out"}`} />)}</div></section>
    <section className="card waiting"><h2>To decide</h2>{open.length ? <ul onClick={() => go("operations")}>{open.slice(0, 4).map((f) => <li key={f.id}><FindLine f={f} /></li>)}</ul> : <p className="empty"><strong>Nothing waits for you</strong>Possible people appear here.</p>}</section>
  </div></div>;
}
const Stat = ({ k, v, s }: { k: string; v: string; s: string }) => <section className="card stat"><div className="fig"><small>{k}</small><b>{v}</b></div><span className="quiet">{s}</span></section>;
function useWidth() { const ref = useRef<HTMLDivElement>(null), [w, set] = useState(0); useLayoutEffect(() => { const e = ref.current!, o = new ResizeObserver(() => set(Math.floor(e.clientWidth))); o.observe(e); return () => o.disconnect(); }, []); return [ref, w] as const; }
/** How the map grows. One line, so the title names it. */
function Growth() {
  const h = useApp((s) => s.snap!.history), [ref, W] = useWidth(), [on, setOn] = useState<number | null>(null), H = 210, L = 46, B = 24, T = 10, end = Math.max(240, h.at(-1)?.t ?? 0), x = (t: number) => L + (t / end) * (W - L - 22), y = (v: number) => T + (1 - v) * (H - T - B), line = h.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.coverage).toFixed(1)}`).join(""), p = on === null ? null : h[on], tick = end > 480 ? 120 : 60;
  return <section className="card growth"><h2>How the map grows</h2><p className="quiet">Share of what can be reached, by minute</p><div className="plot" ref={ref} onPointerLeave={() => setOn(null)} onPointerMove={(e) => { const t = ((e.clientX - ref.current!.getBoundingClientRect().left - L) / (W - L - 22)) * end; if (h.length) setOn(h.reduce((b, q, i) => (Math.abs(q.t - t) < Math.abs(h[b].t - t) ? i : b), 0)); }}>
    {W > 0 && <svg width={W} height={H} role="img" aria-label={`The map is at ${pct(h.at(-1)?.coverage ?? 0)}`}>{[0, 0.25, 0.5, 0.75, 1].map((v) => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{pct(v)}</text></g>)}{Array.from({ length: Math.floor(end / tick) + 1 }, (_, i) => <text key={i} x={x(i * tick)} y={H - 4} textAnchor={i ? "middle" : "start"}>{(i * tick) / 60} min</text>)}
      {h.length > 1 && <><path d={`${line}L${x(h.at(-1)!.t)} ${y(0)}L${x(h[0].t)} ${y(0)}Z`} fill="rgba(102,78,255,.18)" /><path d={line} fill="none" stroke="#8b7bff" strokeWidth="2" strokeLinejoin="round" /></>}{p && <><line className="cross" x1={x(p.t)} x2={x(p.t)} y1={T} y2={H - B} /><circle cx={x(p.t)} cy={y(p.coverage)} r="5" fill="#8b7bff" stroke="#151419" strokeWidth="2" /></>}</svg>}
    {p && <p className="tip" style={{ left: Math.min(W - 136, Math.max(L, x(p.t) + 10)) }}><strong>{clock(p.t)}</strong><span>{pct(p.coverage, 1)} on the map</span><span>{p.linked} of {p.air} with a link</span></p>}</div>
    <table className="sr"><caption>How the map grows</caption><tbody>{h.filter((_, i) => i % 6 === 0).map((q) => <tr key={q.t}><th>{clock(q.t)}</th><td>{pct(q.coverage)}</td></tr>)}</tbody></table></section>;
}
/** Under the street is where it is hardest: each row is 4 m of height. */
function Levels() {
  const l = useApp((s) => s.snap!.levels).filter((x) => x.total > 40);
  return <section className="card levels"><h2>By height</h2><p className="quiet">Zero is the street</p><ul>{[...l].reverse().map((x) => <li key={x.z} title={`${x.known.toLocaleString("en")} of ${x.total.toLocaleString("en")} faces`}><span>{x.z > 0 ? "+" : ""}{x.z} m</span><div className="bar"><i style={{ width: pct(x.known / x.total, 1) }} /></div><b>{pct(x.known / x.total)}</b></li>)}</ul></section>;
}
