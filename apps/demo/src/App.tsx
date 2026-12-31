import { useEffect, type ReactNode } from "react";
import { Aircraft } from "./pages/Aircraft";
import { Dashboard } from "./pages/Dashboard";
import { Links, Log, People, Swarm } from "./pages/Lists";
import { Operations } from "./pages/Operations";
import { TryIt } from "./pages/TryIt";
import { clock, pct, send, useApp } from "./store";
import { isUp, PHASE } from "./ui/bits";
import { Icon, NavIcon, type IconName } from "./ui/Icon";

const NAV: { id: string; name: string; short: string; icon: IconName; at: () => ReactNode; bar?: boolean }[] = [
  { id: "dashboard", name: "Dashboard", short: "Dashboard", icon: "dashboard", at: Dashboard },
  { id: "operations", name: "Operations", short: "Map", icon: "map", at: Operations, bar: true },
  { id: "people", name: "People", short: "People", icon: "user", at: People, bar: true },
  { id: "swarm", name: "Swarm", short: "Swarm", icon: "fleet", at: Swarm, bar: true },
  { id: "links", name: "Links", short: "Links", icon: "network", at: Links },
  { id: "aircraft", name: "Aircraft", short: "Aircraft", icon: "carrier", at: Aircraft, bar: true },
  { id: "log", name: "Black box", short: "Log", icon: "box", at: Log },
];
export function App() {
  const page = useApp((s) => s.page), site = useApp((s) => s.site), snap = useApp((s) => s.snap), here = NAV.find((n) => n.id === page) ?? NAV[1], Page = here.at, open = snap?.finds.filter((f) => f.verdict === "open").length ?? 0;
  useEffect(() => { document.title = `${open ? `(${open}) ` : ""}${here.name} · Mussol`; }, [open, here.name]);
  if (!snap || !site) return <div className="loading"><img src="./icon.svg" width="44" height="44" alt="" /><p role="status">Building the site…</p></div>;
  const up = snap.minis.filter(isUp).length, moving = !["ready", "done"].includes(snap.phase);
  return (
    <div className="shell">
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); document.getElementById("content")?.focus(); }}>Skip to the content</a>
      <nav className="sidenav" aria-label="Main">
        <div className="brand"><img src="./icon.svg" width="26" height="26" alt="" /><span className="wordmark" role="img" aria-label="Mussol">{[..."MUSSOL"].map((l, i) => <span key={i} aria-hidden="true" style={{ opacity: [1, 1, 1, 0.88, 0.7, 0.5][i] }}>{l}</span>)}</span></div>
        <ul>{NAV.map((n) => <li key={n.id} className={n.bar ? undefined : "rest"}><a href={`#/${n.id}`} title={n.name} aria-current={n === here ? "page" : undefined} aria-label={n.id === "people" && open ? `${n.name}, ${open} to decide` : n.name}><i><NavIcon name={n.icon} /></i><span className="long">{n.name}</span><span className="short" aria-hidden="true">{n.short}</span>{n.id === "people" && open > 0 && <b className="count" aria-hidden="true">{open}</b>}</a></li>)}</ul>
        <a className="docs" href="./docs/" title="Documentation"><i><NavIcon name="layers" /></i><span className="long">Documentation</span></a>
      </nav>
      <div className="body">
        <header className="topbar">
          <div className="crumb"><small><Icon name="home" size={14} /> / {site.name} <span className="simulated">Simulated</span></small><h1>{here.name}</h1></div>
          <div className="mission"><Fig label="Phase">{PHASE[snap.phase]}</Fig><Fig label="In the air" unit={`/${snap.minis.length}`}>{up}</Fig><Fig label="On the map">{pct(snap.coverage)}</Fig><Fig label="To decide" tone={open ? "bad" : ""}>{open}</Fig></div>
          <div className="facts"><time>{clock(snap.t)}</time><button type="button" className="recall" disabled={!moving || ["return", "recovery"].includes(snap.phase)} onClick={() => send({ kind: "recall" })}><Icon name="undo" />Return all</button></div>
        </header>
        <main id="content" tabIndex={-1}><Page /></main>
        <TryIt />
      </div>
    </div>
  );
}
export const Fig = ({ label, unit, tone = "", children }: { label: string; unit?: string; tone?: string; children: ReactNode }) => <div className={`fig ${tone}`}><small>{label}</small><b>{children}{unit && <em>{unit}</em>}</b></div>;
