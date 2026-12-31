import { useEffect, useRef } from "react";
import type { Find, Recovery } from "@mussol/engine";
import type { MiniView } from "../protocol";
import { clock, go, pct, pickFind, pickMini, send, set, useApp } from "../store";
import { Battery, FindLine, Glyph, isOut, KIND, linkOf, MiniLine, STATE, tone, Verdict } from "../ui/bits";
import { Icon } from "../ui/Icon";
import { Scene, stage } from "../ui/Scene";
import { MINIS } from "@mussol/engine";

export function Operations() {
  const snap = useApp((s) => s.snap)!, id = useApp((s) => s.mini), fid = useApp((s) => s.find), mini = snap.minis.find((m) => m.id === id), find = snap.finds.find((f) => f.id === fid);
  return <div className="operations"><Scene /><div className="side">{find ? <FindCard key={find.id} f={find} /> : mini ? <MiniCard key={mini.id} m={mini} /> : <Overview />}</div></div>;
}
function Overview() {
  const snap = useApp((s) => s.snap)!, open = snap.finds.filter((f) => f.verdict === "open"), sure = snap.finds.filter((f) => f.verdict === "person"), out = snap.minis.filter(isOut), rank = (m: MiniView) => (m.state === "down" ? 0 : tone(m) ? 1 : m.code[0] === "F" ? 2 : 3), last = snap.events.slice(-3).reverse();
  return (<>
    {open.length > 0 && <section className="card alert"><header><div><h2>{open.length === 1 ? "1 possible person" : `${open.length} possible people`}</h2><small>A person decides, always</small></div></header><ul>{open.slice(0, 4).map((f) => <li key={f.id}><FindLine f={f} /></li>)}</ul>{open.length > 4 && <button type="button" className="link" onClick={() => go("people")}>See all {open.length}</button>}</section>}
    {snap.recovery && <Change r={snap.recovery} done={snap.phase === "done"} />}
    <section className="card"><h2>{snap.phase === "done" ? "Mission complete" : snap.phase === "survey" ? "Duc 40 looks from above" : snap.phase === "release" ? "Cells opening" : snap.phase === "recovery" ? "Everybody is back" : "Now"}</h2>
      <div className="bar big" role="img" aria-label={`${pct(snap.coverage)} on the map`}><i style={{ width: pct(snap.coverage, 1) }} /></div><p className="quiet">{pct(snap.coverage)} of what can be reached is on the map{sure.length > 0 && `, and ${sure.length} ${sure.length === 1 ? "person" : "people"} confirmed`}.</p>
      <ul className="news">{last.map((e) => <li key={`${e.t}${e.text}`} className={e.tone}><time>{clock(e.t)}</time><span>{e.text}</span></li>)}</ul></section>
    {(!snap.recovery || out.length > 0) && <section className="card"><header><h2>{out.length} minis outside</h2><small>of {snap.minis.length}</small></header>{out.length ? <ul>{[...out].sort((a, b) => rank(a) - rank(b) || a.id - b.id).map((m) => <li key={m.id}><MiniLine m={m} /></li>)}</ul> : <p className="quiet">They wait in their cells until the site has been seen from above.</p>}</section>}
  </>);
}
/** The way back on board, step by step. */
function Change({ r, done }: { r: Recovery; done: boolean }) {
  const order = ["landing", "out", "in", "takeoff"], now = done ? (r.change ? 4 : 1) : order.indexOf(r.step), steps = r.change ? ["Duc 40 lands", "The used cassette comes out", "A charged one goes in", "Duc 40 takes off"] : ["Duc 40 lands with its minis"];
  return <section className="card"><header><h2>{r.change ? "Cassette change" : "Landing"}</h2><button type="button" className="link" onClick={() => stage?.go("runway")}>See it closely</button></header>
    <ol className="steps">{steps.map((s, i) => <li key={s} className={i < now ? "ok" : i === now ? "now" : ""} aria-current={i === now ? "step" : undefined}><i>{i < now && <Icon name="check" size={12} />}</i>{s}</li>)}</ol>
    {r.toPack > 0 && <><div className="bar big" role="img" aria-label={`${r.packed} of ${r.toPack} minis in their cassette`}><i style={{ width: `${(r.packed / r.toPack) * 100}%` }} /></div><p className="quiet">{r.packed} of {r.toPack} minis folded into their cassette, at the meeting point.</p></>}</section>;
}
const Close = ({ act }: { act: () => void }) => <button type="button" className="icon-btn" aria-label="Close" onClick={act}><Icon name="close" /></button>;
function MiniCard({ m }: { m: MiniView }) {
  const eye = useRef<HTMLCanvasElement>(null), model = MINIS.find((x) => x.code === m.code)!, out = isOut(m);
  useEffect(() => { if (stage) { stage.eyeOut = eye.current; stage.picked = m.id; if (out) stage.look(m.p, 46); } return () => { if (stage) stage.eyeOut = null; }; }, []);
  return (
    <section className="card selected mini-card"><header><Glyph code={m.code} size={36} /><div><h2>{m.name}</h2><small>{model.role}</small></div><Close act={() => pickMini(null)} /></header>
      <p className="status"><span className={`pill ${tone(m) || "info"}`}>{STATE[m.state]}</span><Battery v={m.battery} /></p>
      {out && <div className="eye"><canvas ref={eye} width={632} height={356} /><span>What it has mapped, from its place</span></div>}
      <dl><Row k="Place">{m.place}</Row><Row k="Link">{linkOf(m)}</Row>{model.fibre_m && m.branca >= 0 && <Row k="Fibre left">{m.fibreOk ? `${Math.round(model.fibre_m - m.fibre)} m of ${model.fibre_m}` : "Released or cut"}</Row>}<Row k="Mapped by it">{m.voxels.toLocaleString("en")} m³</Row><Row k="Model">{KIND[m.code]}, {model.mass_g} g</Row></dl>
      <div className="actions"><button type="button" onClick={() => stage?.look(m.p, 40)}><Icon name="goto" />Show</button>{m.fibreOk && m.fibre > 5 && <button type="button" onClick={() => send({ kind: "cut", id: m.id })}>Cut its fibre</button>}<button type="button" disabled={!["exploring", "carrying", "posting", "post"].includes(m.state)} onClick={() => send({ kind: "recallOne", id: m.id })}><Icon name="undo" />Return</button></div>
    </section>
  );
}
const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="row"><dt>{k}</dt><dd>{children}</dd></div>;
function FindCard({ f }: { f: Find }) {
  const way = useApp((s) => s.way), snap = useApp((s) => s.snap)!, site = useApp((s) => s.site)!, level = f.pos[2] - site.ground, decide = (verdict: Find["verdict"]) => send({ kind: "decide", id: f.id, verdict });
  useEffect(() => { if (way.length > 1) stage?.frameWay(way); }, [way]);
  useEffect(() => { if (f.pos[2] >= site.ground) set({ look: { ...lookNow(), cut: level + 2 } }); return () => set({ look: { ...lookNow(), cut: null } }); }, []);
  return (
    <section className={`card selected ${f.verdict === "open" ? "alert" : ""}`}><header><div><h2>Possible person</h2><small>{f.place} · {level === 0 ? "street level" : level > 0 ? `${level} m up` : `${-level} m below the street`}</small></div><Close act={() => pickFind(null)} /></header>
      <p className="status"><Verdict f={f} /><span>Confidence {pct(f.confidence)}</span></p>
      <p>Seen first by {snap.minis[f.by].name} at {clock(f.at)}{f.seenBy.length > 1 && `, and then by ${f.seenBy.slice(1).map((i) => snap.minis[i].name).join(", ")}`}.</p>
      <div className="wayin"><Icon name="route" /><div><strong>{way.length ? `Way in: ${way.length - 1} m` : "Looking for a way in"}</strong><small>{way.length ? "The green line, from the meeting point, over the map known now" : "Over the map known now"}</small></div>{way.length > 0 && <button type="button" className="link" onClick={() => send({ kind: "way", id: f.id })}>Again</button>}</div>
      <div className="decide">{f.verdict === "open" ? <div className="verdicts"><button type="button" onClick={() => decide("nothing")}>Not a person</button><button type="button" className="primary" onClick={() => decide("person")}><Icon name="check" />Confirm</button></div> : <div className="verdicts"><span>{f.verdict === "person" ? "Confirmed. The way in is for the rescue team." : "Closed as not a person."}</span><button type="button" className="link" onClick={() => decide("open")}>Undo</button></div>}</div>
    </section>
  );
}
import { get } from "../store";
const lookNow = () => get().look;
