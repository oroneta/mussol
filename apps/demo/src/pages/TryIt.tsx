import { SITES } from "@mussol/engine";
import { newMission, otherSeed, send, setSpeed, useApp } from "../store";
import { Icon } from "../ui/Icon";
import { useState } from "react";
const SPEEDS = [0, 1, 4, 10];
/** What can happen in a mission, one press away, under every page. */
export function TryIt() {
  const snap = useApp((s) => s.snap)!, asked = useApp((s) => s.asked), speed = useApp((s) => s.speed), [open, setOpen] = useState(true), on = ["release", "search"].includes(snap.phase), fibres = snap.minis.some((m) => m.fibreOk && m.branca >= 0 && m.fibre > 10 && !["home", "down"].includes(m.state));
  return (
    <section className={`try ${open ? "open" : ""}`} aria-label="Try it">
      <button type="button" className="try-fold" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="sim" />Try it<Icon name="chevron" size={14} /></button>
      <div className="tabs" role="group" aria-label="Speed">{SPEEDS.map((v) => <button type="button" key={v} aria-pressed={speed === v} aria-label={v ? `${v} times real time` : "Pause"} onClick={() => setSpeed(v)}>{v ? `${v}×` : <Icon name="hold" size={14} />}</button>)}</div>
      {open && <><div className="tabs" role="group" aria-label="Site">{SITES.map((s) => <button type="button" key={s.id} title={s.brief} aria-pressed={asked.site === s.id} onClick={() => newMission({ site: s.id })}>{s.name}</button>)}</div>
        <div className="scene-buttons">
          <button type="button" disabled={!on || !fibres} onClick={() => send({ kind: "cut" })}>Cut a fibre</button><button type="button" disabled={!on} onClick={() => send({ kind: "lose", n: 5 })}>Lose 5 minis</button><button type="button" disabled={!on} aria-pressed={snap.jammed} onClick={() => send({ kind: "jam", on: !snap.jammed })}>Interference</button><button type="button" disabled={snap.phase !== "search"} onClick={() => send({ kind: "shock" })}>Aftershock</button>
          <button type="button" aria-pressed={!asked.fibre} title="The same mission, with Scouts in place of the Fils" onClick={() => newMission({ fibre: !asked.fibre })}>Without fibre</button><button type="button" onClick={() => newMission()}><Icon name="undo" size={15} />Again</button><button type="button" onClick={otherSeed}>Another disaster</button>
        </div></>}
    </section>
  );
}
