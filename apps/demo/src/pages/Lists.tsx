import { useState } from "react";
import { MINIS } from "@mussol/engine";
import { clock, go, pct, pickFind, pickMini, useApp } from "../store";
import { Battery, Glyph, isOut, isUp, KIND, linkOf, STATE, tone, Verdict } from "../ui/bits";
import { Icon } from "../ui/Icon";

export function People() {
  const finds = useApp((s) => s.snap!.finds), minis = useApp((s) => s.snap!.minis), rank = { open: 0, person: 1, nothing: 2 };
  return <div className="page"><section className="card"><header><div><h2>Possible people</h2><small>The minis propose and a person decides. Each one has its way in over the map.</small></div></header>
    {finds.length ? <table className="table"><thead><tr><th>Place</th><th>Seen by</th><th>First seen</th><th>Confidence</th><th>Decision</th><th /></tr></thead><tbody>{[...finds].sort((a, b) => rank[a.verdict] - rank[b.verdict] || b.confidence - a.confidence).map((f) => <tr key={f.id}><td><strong>{f.place}</strong></td><td data-l="Seen by">{f.seenBy.map((i) => minis[i].name).join(", ")}</td><td data-l="First seen">{clock(f.at)}</td><td data-l="Confidence">{pct(f.confidence)}</td><td data-l="Decision"><Verdict f={f} /></td><td><button type="button" onClick={() => { pickFind(f.id); go("operations"); }}>See and decide</button></td></tr>)}</tbody></table>
      : <p className="empty"><strong>Nobody seen yet</strong>What the minis find appears here.</p>}</section></div>;
}
export function Swarm() {
  const minis = useApp((s) => s.snap!.minis), [kind, setKind] = useState("all"), kinds = ["XS", "XT", "XL", "XR", "F3", "F10"].filter((k) => minis.some((m) => m.code === k)), list = minis.filter((m) => kind === "all" || m.code === kind);
  return <div className="page"><ul className="models">{kinds.map((k) => { const x = MINIS.find((m) => m.code === k)!, n = minis.filter((m) => m.code === k); return <li key={k}><button type="button" className="card" aria-pressed={kind === k} onClick={() => setKind(kind === k ? "all" : k)}><Glyph code={k} size={32} /><span><strong>{KIND[k]}</strong><small>{x.link === "fibre" ? "Fibre" : "Radio"}, {x.flight_min} min</small></span><b>{n.length}</b></button></li>; })}</ul>
    <section className="card"><header><div><h2>{kind === "all" ? "All the minis" : KIND[kind]}</h2><small>{list.filter(isUp).length} in the air of {list.length}</small></div>{kind !== "all" && <button type="button" onClick={() => setKind("all")}>See all</button>}</header>
      <table className="table"><thead><tr><th>Mini</th><th>Doing</th><th>Place</th><th>Link</th><th>Mapped</th><th>Battery</th></tr></thead><tbody>{list.map((m) => <tr key={m.id}><td><button type="button" className="line" onClick={() => { pickMini(m.id); go("operations"); }}><Glyph code={m.code} /><strong>{m.name}</strong></button></td><td data-l="Doing" className={tone(m)}>{STATE[m.state]}</td><td data-l="Place">{m.place}</td><td data-l="Link">{linkOf(m)}</td><td data-l="Mapped">{m.voxels.toLocaleString("en")} m³</td><td data-l="Battery"><Battery v={m.battery} /></td></tr>)}</tbody></table></section></div>;
}
/** Who hears whom: the Duc and the Brancas at the top, and each hop one row below. */
export function Links() {
  const snap = useApp((s) => s.snap)!, out = snap.minis.filter(isOut), W = 1100, rows = Math.max(1, ...out.filter((m) => m.linked).map((m) => m.hops)), at = new Map<number, [number, number]>(), H = 120 + rows * 105 + 70;
  const roots: [number, string, number, boolean][] = [[-100, "Duc 40", 0.5, snap.carrier.on && !snap.carrier.gone], ...snap.brancas.map((b, i): [number, string, number, boolean] => [-2 - b.id, `Branca ${b.id + 1}`, i ? 0.87 : 0.13, b.state === "down"])];
  for (const [id, , x] of roots) at.set(id, [x * W, 44]);
  for (let h = 1; h <= rows; h++) { const l = out.filter((m) => m.linked && m.hops === h).sort((a, b) => (at.get(a.via)?.[0] ?? 0) - (at.get(b.via)?.[0] ?? 0) || a.id - b.id); l.forEach((m, i) => at.set(m.id, [((i + 0.5) / l.length) * (W - 40) + 20, 44 + h * 105 + (l.length > 14 && i % 2 ? 34 : 0)])); }
  const alone = out.filter((m) => !m.linked && m.state !== "falling" && m.state !== "down"); alone.forEach((m, i) => at.set(m.id, [((i + 0.5) / alone.length) * (W - 40) + 20, H - 26]));
  const up = out.filter((m) => isUp(m) && m.state !== "falling"), linked = up.filter((m) => m.linked), fibre = snap.minis.filter((m) => m.fibreOk && m.branca >= 0 && m.fibre > 0);
  return <div className="page"><div className="facts-row"><Fact k="With a link now" v={up.length ? pct(linked.length / up.length) : "–"} s={`${linked.length} of ${up.length} minis`} /><Fact k="Fibre laid" v={`${Math.round(snap.minis.reduce((n, m) => n + m.fibre, 0))} m`} s={`${fibre.length} whole`} /><Fact k="Most hops" v={String(Math.max(0, ...linked.map((m) => m.hops)))} s="from the Duc or a Branca" /><Fact k="Alone" v={String(alone.length)} s="they bring their map back" /></div>
    <section className="card"><header><div><h2>Who hears whom</h2><small>By fibre in blue, by radio in violet. A mini without a link keeps its map and carries it to the next one.</small></div>{snap.jammed && <span className="pill bad">Interference</span>}</header>
      <div className="topology"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${linked.length} of ${up.length} minis have a link`}>
        {out.map((m) => { const a = at.get(m.id), b = at.get(m.via); return a && b && m.linked && <path key={m.id} className={m.fibreOk && m.via <= -2 && m.via > -100 ? "edge fibre" : "edge"} d={`M${b[0]} ${b[1]}C${b[0]} ${(a[1] + b[1]) / 2} ${a[0]} ${(a[1] + b[1]) / 2} ${a[0]} ${a[1]}`} />; })}
        {roots.map(([id, n, x, on]) => <g key={id} className={`node ${on ? "" : "off"}`} transform={`translate(${x * W} 44)`}><circle r="17" /><path d={id === -100 ? "M0-10 2.500-3 10 3v2L2 3 1 9h-2L-2 3l-8 2V3l7.500-6z" : "M0 9V-3m0-6v6m-6 12h12M-6-7a9 9 0 0 0 0 8M6-7a9 9 0 0 1 0 8"} /><text y="-25">{n}</text></g>)}
        {out.map((m) => { const p = at.get(m.id); return p && <g key={m.id} className={`node small ${m.code[0] === "F" ? "fibre" : m.state === "post" ? "post" : ""} ${m.linked ? "" : "alone"}`} transform={`translate(${p[0]} ${p[1]})`} onClick={() => { pickMini(m.id); go("operations"); }}><circle r="8" /><title>{`${m.name}: ${linkOf(m)}`}</title>{(m.code[0] === "F" || m.state === "post") && <text y="23">{m.name}</text>}</g>; })}
        {alone.length > 0 && <text className="sub" x="10" y={H - 50}>Without a link</text>}
      </svg></div></section></div>;
}
const Fact = ({ k, v, s }: { k: string; v: string; s: string }) => <div><span>{k}</span><strong>{v}</strong><span>{s}</span></div>;
export function Log() {
  const events = useApp((s) => s.snap!.events), [q, setQ] = useState(""), list = events.filter((e) => e.text.toLowerCase().includes(q.toLowerCase())).reverse();
  return <div className="page"><section className="card"><header><div><h2>Black box</h2><small>Everything that happened, in order. The newest is first.</small></div><input type="search" placeholder="Search" aria-label="Search the black box" value={q} onChange={(e) => setQ(e.target.value)} /></header>
    <ul className="news full">{list.map((e, i) => <li key={events.length - i} className={e.tone}><time>{clock(e.t)}</time><span>{e.text}</span></li>)}</ul>{!list.length && <p className="empty"><Icon name="box" /> Nothing with these words</p>}</section></div>;
}
