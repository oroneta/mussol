import { useEffect, useRef, useState } from "react";
import { feed, get, pickFind, pickMini, useApp } from "../store";
import { Stage, type View } from "../three/stage";
import { Icon } from "./Icon";
/** One 3D view for the page that shows it. What was already known is drawn again when it opens. */
export let stage: Stage | null = null;
export function Scene({ tools = true }: { tools?: boolean }) {
  const box = useRef<HTMLDivElement>(null), over = useRef<HTMLDivElement>(null), look = useApp((s) => s.look), snap = useApp((s) => s.snap), site = useApp((s) => s.site)!, mini = useApp((s) => s.mini), way = useApp((s) => s.way), find = useApp((s) => s.find), [failed, setFailed] = useState(false);
  useEffect(() => {
    let s: Stage; try { s = stage = new Stage(box.current!); } catch { setFailed(true); return; }
    s.setSite(get().site!); for (const v of feed.known) s.addVoxels(v); s.onPick = pickMini;
    const voxels = (at: Int32Array | null) => { if (at) s.addVoxels(at); else queueMicrotask(() => s.setSite(get().site!)); }, lines = s.setLines.bind(s); feed.voxels.add(voxels); feed.lines.add(lines);
    s.onMarks = (l) => { for (const m of l) { const el = over.current?.querySelector<HTMLElement>(`[data-mark="${m.id}"]`); if (el) { el.style.visibility = m.shown ? "visible" : "hidden"; el.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`; } } };
    return () => { feed.voxels.delete(voxels); feed.lines.delete(lines); s.stop(); stage = null; };
  }, []);
  useEffect(() => { if (snap) stage?.update(snap); }, [snap]);
  useEffect(() => { stage?.setLook(look); }, [look]); useEffect(() => { if (stage) stage.picked = mini; }, [mini]); useEffect(() => { stage?.setWay(way); }, [way]);
  const finds = snap?.finds ?? [], places = look.names ? site.places : [];
  useEffect(() => { stage?.setMarks([...places.map((p, i) => ({ id: `p${i}`, p: [(p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2, p.floor >= site.ground ? p.top + 3 : p.floor] })), { id: "rally", p: site.rally }, { id: "runway", p: [(site.runway.from[0] + site.runway.to[0]) / 2, site.runway.from[1] - 13, site.ground] }, ...finds.map((f) => ({ id: `f${f.id}`, p: f.pos }))]); }, [finds.length, site, look.names]);
  if (failed) return <div className="map empty"><strong>This browser cannot draw in 3D</strong>The other pages show the same mission.</div>;
  return (
    <div className="map"><div className="gl" ref={box} /><div className="marks" ref={over}>
      {places.map((p, i) => <span key={p.name} data-mark={`p${i}`} className={`place ${p.floor < site.ground ? "deep" : ""}`}><b>{p.name}</b></span>)}<span data-mark="rally" className="place rally"><b>Meeting point</b></span>{snap?.recovery && look.names && <span data-mark="runway" className="place rally"><b>Runway</b></span>}
      {finds.map((f) => <button type="button" key={f.id} data-mark={`f${f.id}`} className={`find ${f.verdict} ${find === f.id ? "on" : ""}`} aria-label={`Possible person in ${f.place}`} onClick={() => pickFind(f.id)}><i><Icon name="user" size={14} /></i></button>)}
    </div>{tools && <Tools />}</div>
  );
}
const VIEWS: [View, string][] = [["whole", "Whole site"], ["above", "From above"], ["side", "From the side"], ["duc", "Follow the Duc"]];
import { set } from "../store";
function Tools() {
  const look = useApp((s) => s.look), site = useApp((s) => s.site)!, landing = useApp((s) => !!s.snap?.recovery), [open, setOpen] = useState(false), top = Math.max(...site.places.map((p) => p.top)) - site.ground + 1, low = -site.ground + 2, change = (x: Partial<typeof look>) => set({ look: { ...look, ...x } });
  return (
    <div className="map-tools">
      <div className="zoom"><button type="button" aria-label="Closer" onClick={() => stage?.zoom(0.75)}><Icon name="plus" /></button><button type="button" aria-label="Further" onClick={() => stage?.zoom(1.33)}><Icon name="minus" /></button></div>
      <button type="button" className="tool" aria-label="Whole site" title="Whole site" onClick={() => stage?.go("whole")}><Icon name="frame" /></button>
      <button type="button" className="tool" aria-label="Views and layers" title="Views and layers" aria-expanded={open} aria-pressed={open} onClick={() => setOpen(!open)}><Icon name="layers" /></button>
      <label className="cutter" title="Hide what is above this height"><input type="range" aria-label="Look inside: hide what is above" min={low} max={top} value={look.cut ?? top} onChange={(e) => { const v = +e.target.value; change({ cut: v >= top ? null : v }); }} /><span>{look.cut === null ? "All" : `${look.cut > 0 ? "+" : ""}${look.cut} m`}</span></label>
      {open && <fieldset className="layers"><legend>See</legend><div className="views">{[...VIEWS, ...(landing ? [["runway", "The runway"] as [View, string]] : [])].map(([v, n]) => <button type="button" key={v} onClick={() => stage?.go(v)}>{n}</button>)}</div>
        {([["points", "Map"], ["fibre", "Fibres"], ["links", "Radio links"], ["names", "Names"]] as const).map(([k, n]) => <label key={k}><input type="checkbox" checked={look[k]} onChange={(e) => change({ [k]: e.target.checked })} />{n}</label>)}
        <ul className="key"><li><i style={{ background: "#fff" }} />Mini by radio</li><li><i style={{ background: "#19e3f5" }} />Mini by fibre</li><li><i style={{ background: "#e667b5" }} />Radio post</li><li><i style={{ background: "#ffb547" }} />Without a link</li><li><i style={{ background: "#f5535a" }} />Down</li></ul><p>Aircraft are drawn larger than they are.</p></fieldset>}
    </div>
  );
}
