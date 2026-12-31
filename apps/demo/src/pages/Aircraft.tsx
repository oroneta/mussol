import { useEffect, useRef, useState } from "react";
import { CARRIERS, MINIS } from "@mussol/engine";
import { Viewer } from "../three/viewer";
import FLEET from "../../../../spec/fleet.json" with { type: "json" };
const SAY: Record<string, string> = {
  D40: "The carrier. It sees the site first from above, opens its 36 cells one by one, and then circles as the highest radio of the swarm.", D240: "The same idea for a whole town: six bays, 216 cells and six Brancas.", B: "It lands at a way in and holds the end of the fibres. Radio on one side, light on the other.",
  XS: "The most numerous. Two eyes that measure depth, and a light.", XT: "It sees warmth through dust and darkness, and gives a second opinion on what a Scout has seen.", XL: "For halls, streets and large galleries: eighteen metres around in each turn.", XR: "It goes where somebody was last heard, lands and saves its battery. From there it passes on the radio of the others.",
  F3: "It lets out its own fibre behind it, so the line never drags. Walls and rock do not matter.", F10: "A kilometre of fibre that weighs less than a letter for each hundred metres. For tunnels and mines.",
};
export function Aircraft() {
  const [code, setCode] = useState("D40"), [open, setOpen] = useState(1), box = useRef<HTMLDivElement>(null), view = useRef<Viewer | null>(null), shown = useRef(""), m = MINIS.find((x) => x.code === code), c = CARRIERS.find((x) => x.code === code);
  useEffect(() => { view.current = new Viewer(box.current!); return () => { view.current?.stop(); view.current = null; shown.current = ""; }; }, []);
  useEffect(() => { view.current?.show(code, open, shown.current === code ? null : c ? "below" : "side"); shown.current = code; }, [code, open]);
  const facts: [string, string][] = m ? [["Mass", `${m.mass_g} g`], ["In the air", `${m.flight_min} min`], ["Speed inside", `${m.speed_ms} m/s`], ["Link", m.fibre_m ? `Fibre, ${m.fibre_m} m` : "Radio, mesh"], ["Sees", m.sensors.join(", ")], ["Folded", `${m.folded_mm.join(" × ")} mm`]] : c ? [["Minis on board", String(c.minis)], ["Cells", `${c.cells}, in ${c.bay}`], ["Brancas", `${c.brancas}, with ${c.fil_per_branca} Fils each`], ["Take-off mass", `${c.mass_kg} kg`], ["Span", `${c.span_m} m`], ["Speed at release", `${c.release_ms} m/s`], ["In the air", `${c.endurance_min} min`]] : [["Mass, empty", `${FLEET.branca.mass_kg} kg`], ["Holds", "2 to 4 fibres"], ["Carries down", "Its own Fils"]];
  return <div className="page aircraft"><div className="tabs" role="group" aria-label="Aircraft">{[...CARRIERS, { code: "B", name: "Branca" }, ...MINIS].map((x) => <button type="button" key={x.code} aria-pressed={x.code === code} onClick={() => setCode(x.code)}>{x.name}</button>)}</div>
    <div className="hangar"><div className="viewer" ref={box} /><section className="card"><h2>{(m ?? c ?? { name: "Branca" }).name}</h2><p className="role">{m ? m.role : c ? "Carrier, with a jet engine" : "The branch where the fibres end"}</p><p>{SAY[code]}</p><dl>{facts.map(([k, v]) => <div className="row" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {m && <label className="fold">Folded for its cell<input type="range" min={0} max={1} step={0.02} value={open} onChange={(e) => setOpen(+e.target.value)} />Open</label>}<small>Design concept. Figures are calculated.</small></section></div></div>;
}
