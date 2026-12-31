# Mussol

A swarm for rescue. A carrier shaped like a flying wing brings 40 mini drones to a disaster and releases them in the air. They go into every room, gallery and basement by themselves, and build one map of everything. A person decides who is sent where.

![The map of a collapsed district as the minis build it, with possible people marked](docs/images/operations.jpg)

**Try it:** [a whole rescue in your browser](https://oroneta.github.io/mussol/). **Read about it:** [the documentation](https://oroneta.github.io/mussol/docs/).

Mussol is in development. The whole mission runs in a simulator, in your browser, and the aircraft are design concepts sized by calculation.

## The idea

1. **Duc**, the carrier, flies over and draws the first map from above.
2. It opens its cells one by one. The minis fall, unfold and fly.
3. Each mini chooses where to go next. Nobody pilots them, and no two go to the same place.
4. Radio does not cross rubble well, so some minis unroll an **optical fibre** behind them, and others land as **radio posts**.
5. The map shows possible people, and the way in to each one.
6. Every mini comes back to the meeting point with battery to spare. The team puts them in a cassette, and the Duc takes off with it again.

## The aircraft

![Duc 40, the carrier](docs/images/duc-40.jpg)

| | What | Carries or links |
|---|---|---|
| **Duc 40** | Carrier, a flying wing of 4.4 m, 47 kg | 40 minis |
| **Duc 240** | Carrier for a whole town, 9.2 m, 205 kg | 240 minis |
| **Xot** Scout, Thermal, Lidar, Relay | Minis of about 190 g, with 3 inch propellers | Radio, from one to the next |
| **Fil** 300, 1000 | Minis with a reel | Optical fibre, 300 m or 1 km |
| **Branca** | The base where the fibres end | Released with the minis |
| **Cassette** | The bay in one piece, with 36 cells | Takes the minis back on board, and charges them |

Figures are [calculated](docs/CALCULATIONS.md). More in [Aircraft](docs/guide/aircraft.md).

## Where things are

| Folder | What |
|---|---|
| [`apps/demo`](apps/demo) | The control panel, on a simulated disaster, in the browser |
| [`packages/engine`](packages/engine) | The swarm: exploration, map, links and people. It has no dependencies |
| [`spec`](spec) | The agreements between the parts. **Start with [ARCHITECTURE.md](spec/ARCHITECTURE.md)** |
| [`docs`](docs) | [Documentation](docs/guide) and [calculations](docs/CALCULATIONS.md) |
| [`tools`](tools) | The sizing of the aircraft, and publishing |

## Work on it

It needs Node 22.18 or later, and pnpm.

```bash
pnpm install
pnpm dev         # the demo, at http://127.0.0.1:5205
pnpm test        # whole missions, checked from start to end
pnpm typecheck
pnpm size        # sizes the aircraft again
pnpm bench mine 1 3   # the same missions with and without fibre
```

## Licences

| Part | Licence |
|---|---|
| Typeface Plus Jakarta Display | [OFL](apps/demo/src/fonts/OFL.txt) |
| Everything else, with the names, the logo and the pictures | (c) Oroneta, all rights reserved |
