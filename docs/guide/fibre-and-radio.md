# Fibre and radio

A map is only useful when it comes out. Concrete and rock stop radio, so Mussol uses three ways and mixes them.

## By radio, from one to the next

Each Xot passes on what it hears. A mini deep inside reaches the Duc in a few hops.

## With posts

A Relay flies to where the radio fades, lands there and stops its motors. From then on it only repeats, and that takes little battery.

## By optical fibre

A Fil carries its reel on board and leaves the fibre behind as it goes, so nothing is dragged. The other end is in the Branca.

- It goes round corners and through rock, as far as its length.
- Interference does not touch it, and it does not interfere with anything.
- Bare fibre weighs about 67 g for each kilometre, calculated.
- A Fil also has a short radio, so it is the way out for the Xots around it.

![Links: fibre in blue and radio in violet](../images/links.jpg)

## When there is no link

The mini goes on, and keeps its map. After 45 seconds alone, it carries the map back until somebody hears it. In the panel, a mini without a link is amber.

![The same swarm under strong interference: the fibres stay](../images/links-interference.jpg)

## How much it helps

The same missions in the simulator, with three disasters of each kind. "With a link" is the average share of the minis that can talk at any moment.

| | | 90 % of the map after | With a link |
|---|---|---|---|
| **Mine** | Fibre and relays | 217 to 263 s | 77 to 82 % |
| | Relays, no fibre | 241 to 287 s | 44 to 49 % |
| | Radio alone | 241 to 244 s | 33 to 48 % |
| **District** | Fibre and relays | 179 to 181 s | 87 to 93 % |
| | Relays, no fibre | 196 to 198 s | 80 to 85 % |
| | Radio alone | 197 to 213 s | 82 to 85 % |

In all 18 missions the swarm found every person, mapped 99 % or more of what can be reached, and brought its 40 minis home in 6 to 10 minutes.

Fibre makes the most difference in the mine, where radio does not get out through the rock: the map takes about the same time, and nearly twice as many minis can talk while they make it. In the district the map also grows sooner. The reaches by radio are assumptions, and [Architecture](../../spec/ARCHITECTURE.md#links) has them all. To repeat it: `pnpm bench mine 1 3`.
