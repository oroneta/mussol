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
| **Mine** | Fibre and relays | 198 to 207 s | 73 to 79 % |
| | Relays, no fibre | 213 to 262 s | 43 to 52 % |
| | Radio alone | 257 to 275 s | 36 to 37 % |
| **District** | Fibre and relays | 174 to 183 s | 92 to 94 % |
| | Relays, no fibre | 181 to 205 s | 83 to 87 % |
| | Radio alone | 189 to 197 s | 83 to 87 % |

In all 18 missions the swarm found every person, mapped 99 % or more of what can be reached, and brought its 40 minis home in 6 to 9 minutes.

Fibre makes the most difference in the mine, where radio does not get out through the rock. The reaches by radio are assumptions, and [Architecture](../../spec/ARCHITECTURE.md#links) has them all. To repeat it: `pnpm bench mine 1 3`.
