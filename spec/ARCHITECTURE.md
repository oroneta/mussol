# Architecture

Whoever builds a part reads this first. If something here is wrong, fix it here, not in your part.

**Language: English everywhere.** Product names stay as they are.

## The idea in one sentence

A carrier releases many small drones over a disaster, they map it by themselves, and a rescue team decides over that map.

```
           Duc (carrier, highest radio)
          /        |         \
     radio       radio       radio
        /          |            \
     Xot ──radio── Xot ──radio── Xot (Relay, landed)
                                   \
Branca ══fibre══ Fil ──radio──────── Xot
```

## Names

| Name | What it is | Where |
|---|---|---|
| **Duc** | The carrier | `spec/fleet.json`, `carriers` |
| **Xot** | Minis with radio: Scout, Thermal, Lidar, Relay | `minis`, codes `XS` `XT` `XL` `XR` |
| **Fil** | Minis with optical fibre: 300 and 1000 | `minis`, codes `F3` `F10` |
| **Branca** | The base on the ground where the fibres end | `branca` |
| **Cassette** | The bay in one piece, 36 cells. The minis go back on board in it | `cassette` |

`tools/size.mjs` writes `fleet.json`. The engine, the panel and the documentation read it, so a figure has one home.

## Rules that no part may break

1. **A person decides.** The swarm proposes a possible person. Only somebody at the panel confirms or discards.
2. **Sensors only.** A mini carries cameras, light, lidar and radio. Mussol does not carry weapons or anything to be dropped on somebody.
3. **It looks for people to help them.** It does not recognise faces, and it does not follow anybody.
4. **Return all always works**, in every screen, and it reaches every mini that has a link. A mini without a link comes back by its own rules.
5. **Battery for the way back is never spent** on exploring.
6. **The fibre is collected** when the mission ends.

## The map

- The world is a grid of cubes of 1 m. Each one is unknown, free or solid.
- **Each mini has its own map.** It joins the map of all only when there is a link. The panel never shows what nobody has told.
- What a sensor sees is traced with rays, up to the range of that sensor.
- Coverage is the share of the surfaces that can be reached from the meeting point. A room that is closed on all sides does not count.

## How a mini chooses

1. The engine keeps the edges between the known and the unknown.
2. A mini takes the edge that gives the most new map for the way it costs. Then it claims it, and the others look elsewhere.
3. It flies with A\* over what is known, and keeps 1 m from the others.
4. When there are no edges left, it goes back for a second look at rooms and roofs that are mapped but where no camera was near enough to see a person.

## Links

| Link | Reach in the engine | Crosses a wall |
|---|---|---|
| Xot to Xot | 45 m | Each metre of wall costs 9 m |
| Relay | 75 m | The same |
| Branca, by radio | 70 m | The same |
| Duc | 170 m | The same |
| Fibre | Its length | Yes, it goes round corners |

The reaches by radio are assumed, in `RADIO` in `packages/engine/src/mission.ts`, until they are measured.

A mini that has been alone for 45 s carries its map back until it finds a link. A cut fibre makes a Fil go on by radio.

**Command radio.** The design keeps 5 g in every mini for a separate command radio, planned on [ARIS](https://github.com/aris-radio) as in Oroneta. It takes short orders such as Return, not the map. The engine takes for granted that Return is heard by all.

## Release and recovery

The minis leave in the air, and land at the meeting point. They go back on board in a cassette, on the ground. The Duc never catches a mini in flight. In the engine it is the phase `recovery`, with four steps: `landing`, `out`, `in` and `takeoff`. The steps are in [Release and recovery](../docs/guide/release-and-recovery.md).

The body of the minis is the Micro of Oroneta, made smaller. `tools/micro.mjs` takes its outside from the model of the Micro.

## The demo

`packages/engine` runs in a Web Worker and the page draws what it sends. The same seed always gives the same disaster and the same mission. The page asks nothing from any other server.
