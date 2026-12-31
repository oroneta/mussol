// Sizes every aircraft of Mussol and writes spec/fleet.json and docs/CALCULATIONS.md.
// Usage: node tools/size.mjs
// MAKER marks a figure of the class of part, from data sheets. ASSUMED marks an engineering guess. Nothing is measured.
import { writeFileSync } from "node:fs";
const RHO = 1.225, G = 9.81, RESERVE = 0.2, USABLE = 0.95;

/* ---------- Minis: momentum theory in hover, with a cautious step on top ---------- */
const PROP_IN = 3, FM = 0.55, ETA = 0.72, CAUTION = 1.2;      // figure of merit, motor and controller, step: ASSUMED
const CELL = { wh: 18, g: 78 };                                 // two flat cells in series, 2.4 Ah, 230 Wh/kg: MAKER
const LONG = { wh: 27, g: 117 };                                // the same with 3.6 Ah, for the one with a kilometre of fibre
const COMMON = { frame: 24, motors: 26, propellers: 4, "flight board": 9, "computer and depth camera": 26, "command radio": 4, wiring: 6, battery: CELL.g };
/** Bare fibre: glass of 125 um under a coating of 250 um. Grams for each kilometre, from geometry and density. */
const FIBRE_G_KM = (Math.PI / 4) * (0.125 ** 2 * 2.2 + (0.25 ** 2 - 0.125 ** 2) * 1.1) * 1000;
const spool = (m) => ({ "fibre": (FIBRE_G_KM * m) / 1000, "reel": 6 + m * 0.01, "optical converter": 10 });
const MINIS = [
  { code: "XS", name: "Xot Scout", link: "radio", role: "Opens the map, room by room", extra: { "mesh radio": 5 }, w: 9, ms: 3, sense: { rays: 56, range: 9, person: 5 }, sensors: ["depth camera", "camera", "light"] },
  { code: "XT", name: "Xot Thermal", link: "radio", role: "Looks for the warmth of a person", extra: { "mesh radio": 5, "thermal camera": 9 }, w: 10, ms: 2.5, sense: { rays: 44, range: 9, person: 10 }, sensors: ["thermal camera", "depth camera", "microphone"] },
  { code: "XL", name: "Xot Lidar", link: "radio", role: "Fine map of large spaces", extra: { "mesh radio": 5, "solid state lidar": 32 }, w: 14, ms: 3, sense: { rays: 130, range: 18, person: 4 }, sensors: ["lidar", "camera"] },
  { code: "XR", name: "Xot Relay", link: "radio", role: "Lands where the radio fades and passes it on", extra: { "mesh radio, high power": 10, "folding antenna": 5 }, w: 9, ms: 3, sense: { rays: 24, range: 8, person: 4 }, sensors: ["depth camera"] },
  { code: "F3", name: "Fil 300", link: "fibre", fibre_m: 300, role: "Fibre into basements and ruins", extra: { ...spool(300), "short range radio": 3 }, w: 10, ms: 2.5, sense: { rays: 64, range: 10, person: 6 }, sensors: ["depth camera", "camera", "light"] },
  { code: "F10", name: "Fil 1000", link: "fibre", fibre_m: 1000, role: "Fibre along tunnels and mines", extra: { ...spool(1000), "short range radio": 3 }, w: 10, ms: 3, sense: { rays: 64, range: 12, person: 6 }, sensors: ["depth camera", "camera", "light"] },
];
const A = Math.PI * ((PROP_IN * 0.0254) / 2) ** 2;
const minis = MINIS.map(({ extra, w, ms, ...m }) => {
  const cell = m.code === "F10" ? LONG : CELL, parts = { ...COMMON, ...extra, battery: cell.g }, mass = Object.values(parts).reduce((a, b) => a + b, 0);
  const T = ((mass / 1000) * G) / 4, hover = ((4 * T * Math.sqrt(T / (2 * RHO * A))) / (FM * ETA)) * CAUTION;
  return { ...m, mass_g: Math.round(mass), prop_in: PROP_IN, battery_wh: cell.wh, hover_w: Math.round(hover), electronics_w: w, flight_min: Math.floor((cell.wh * USABLE * (1 - RESERVE) * 60) / (hover + w)), speed_ms: ms, ...(m.link === "radio" && { folded_mm: { XL: [154, 82, 81], XR: [158, 82, 76] }[m.code] ?? [154, 82, 76] }), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v)])) };
});
const mean = (link) => { const l = minis.filter((m) => m.link === link); return l.reduce((n, m) => n + m.mass_g, 0) / l.length / 1000; };
const mini = mean("radio"), fil = mean("fibre");

/* ---------- Carriers: a weight build-up, drag from lift over drag ---------- */
const STRUCTURE = 0.38, CLMAX = 0.9;                            // share of the take-off mass, and lift of a wing without a tail: ASSUMED
const BRANCA = 2.4;                                             // kg, empty: ASSUMED
const CASSETTE = 2;                                             // kg, 36 cells with their contacts, empty: ASSUMED
const CARRIERS = [
  { code: "D40", name: "Duc 40", cells: 36, brancas: 2, perBranca: 2, span_m: 4.4, wing_m2: 4.05, ld: 12, tsfc: 0.19, engine: 3, systems: 4, fuel: 7, bay: "6 x 6" },
  { code: "D240", name: "Duc 240", cells: 216, brancas: 6, perBranca: 4, span_m: 9.2, wing_m2: 17.7, ld: 14, tsfc: 0.15, engine: 10, systems: 10, fuel: 32, bay: "6 bays of 6 x 6" },
];
const carriers = CARRIERS.map((c) => {
  const load = c.cells * mini + (c.cells / 36) * CASSETTE + c.brancas * (BRANCA + c.perBranca * fil), mtow = (load + c.engine + c.systems + c.fuel) / (1 - STRUCTURE);
  const empty = mtow - load, stall = (m) => Math.sqrt((2 * m * G) / (RHO * c.wing_m2 * CLMAX));
  // Fuel: 85 % is for the mission. The mass falls once the minis are out.
  const burn = (m) => c.tsfc * ((m * G) / c.ld), out = burn(mtow), back = burn(empty - c.fuel / 2);
  // On the runway: thrust less the friction of the wheels to take off, and the brakes to stop. It leaves the ground at the speed of release
  const v = Math.ceil(stall(mtow) * 1.3), push = ((mtow * G) / c.ld) * 3, roll = (a) => Math.ceil(v ** 2 / 2 / a);
  return { code: c.code, name: c.name, minis: c.cells + c.brancas * c.perBranca, cells: c.cells, bay: c.bay, brancas: c.brancas, fil_per_branca: c.perBranca, span_m: c.span_m, wing_m2: c.wing_m2, mass_kg: Math.round(mtow), load_kg: +load.toFixed(1), fuel_kg: c.fuel, stall_ms: +stall(mtow).toFixed(1), release_ms: Math.ceil(stall(mtow) * 1.3), endurance_min: Math.floor((c.fuel * 0.85 * 60) / ((out + back) / 2)), thrust_n: Math.round(push), takeoff_m: roll(push / mtow - 0.04 * G), landing_m: roll(2.6) };
});

const fleet = { _: "Written by tools/size.mjs. Calculated, not measured.", minis, carriers, branca: { name: "Branca", mass_kg: BRANCA }, cassette: { name: "Cassette", cells: 36, mass_kg: CASSETTE, full_kg: +(CASSETTE + 36 * mini).toFixed(1), size_mm: [552, 516, 170] } };
writeFileSync(new URL("../spec/fleet.json", import.meta.url), JSON.stringify(fleet, null, 1) + "\n");

const row = (t, l) => `| ${t} | ${l.join(" | ")} |`, head = (l) => `${row("", l)}\n|---|${"---|".repeat(l.length)}`;
const kinds = [...new Set(minis.flatMap((m) => Object.keys(m.parts)))];
writeFileSync(new URL("../docs/CALCULATIONS.md", import.meta.url), `# Calculations

Written by \`tools/size.mjs\`. Change the numbers there and run \`pnpm size\`. Masses, times and speeds are **calculated**.

## Minis

${head(minis.map((m) => m.name))}
${row("Take-off mass", minis.map((m) => `**${m.mass_g} g**`))}
${row("Flight time, 20 % kept", minis.map((m) => `**${m.flight_min} min**`))}
${row("Power in hover", minis.map((m) => `${m.hover_w} W`))}
${row("Electronics", minis.map((m) => `${m.electronics_w} W`))}
${row("Speed inside", minis.map((m) => `${m.speed_ms} m/s`))}
${row("Link", minis.map((m) => (m.fibre_m ? `fibre, ${m.fibre_m} m` : "radio")))}

### Mass of each part, in grams

${head(minis.map((m) => m.name))}
${kinds.map((k) => row(k, minis.map((m) => m.parts[k] ?? "–"))).join("\n")}

### Method

- Propellers of ${PROP_IN} inches. Hover power from momentum theory, with a figure of merit of ${FM}, ${ETA * 100} % for motor and controller, and ${Math.round((CAUTION - 1) * 100)} % on top as a cautious step.
- Battery of ${CELL.wh} Wh, and ${LONG.wh} Wh in Fil 1000. ${USABLE * 100} % is usable and ${RESERVE * 100} % of that is kept.
- Bare fibre of 250 um weighs **${FIBRE_G_KM.toFixed(0)} g for each kilometre**: glass of 125 um at 2.2 g/cm3 under a coating at 1.1 g/cm3.

## Carriers

${head(carriers.map((c) => c.name))}
${row("Minis on board", carriers.map((c) => `**${c.minis}**`))}
${row("Cells", carriers.map((c) => c.cells))}
${row("Take-off mass", carriers.map((c) => `**${c.mass_kg} kg**`))}
${row("Load: minis, cassettes and Brancas", carriers.map((c) => `${c.load_kg} kg`))}
${row("Fuel", carriers.map((c) => `${c.fuel_kg} kg`))}
${row("Span", carriers.map((c) => `${c.span_m} m`))}
${row("Stall speed, full", carriers.map((c) => `${c.stall_ms} m/s`))}
${row("Speed at release", carriers.map((c) => `${c.release_ms} m/s`))}
${row("Time in the air", carriers.map((c) => `**${c.endurance_min} min**`))}
${row("Thrust to install", carriers.map((c) => `${c.thrust_n} N`))}
${row("Run to take off, full", carriers.map((c) => `${c.takeoff_m} m`))}
${row("Run to stop", carriers.map((c) => `${c.landing_m} m`))}

### Method

- Weight build-up: structure is ${STRUCTURE * 100} % of the take-off mass. Load uses the average radio mini, ${(mini * 1000).toFixed(0)} g, the average Fil, ${(fil * 1000).toFixed(0)} g, Brancas of ${BRANCA} kg and cassettes of ${CASSETTE} kg.
- Release at 1.3 times the stall speed. Largest lift coefficient ${CLMAX}.
- Drag from lift over drag (${CARRIERS.map((c) => `${c.name}: ${c.ld}`).join(", ")}), fuel from the thrust-specific consumption of small turbines at part load (${CARRIERS.map((c) => `${c.tsfc} kg/N/h`).join(", ")}). 15 % of the fuel is kept.
- On the runway: level asphalt without wind, wheel friction of 0.04, and brakes of 2.6 m/s². ASSUMED, to be measured.
- Assumed: figure of merit, efficiency, structure share, lift over drag, consumption, mass of the Branca and of the cassette.
`);
console.table(minis.map(({ name, mass_g, hover_w, flight_min }) => ({ name, mass_g, hover_w, flight_min }))); console.table(carriers);
