# Calculations

Written by `tools/size.mjs`. Change the numbers there and run `pnpm size`. Masses, times and speeds are **calculated**.

## Minis

|  | Xot Scout | Xot Thermal | Xot Lidar | Xot Relay | Fil 300 | Fil 1000 |
|---|---|---|---|---|---|---|
| Take-off mass | **297 g** | **309 g** | **342 g** | **313 g** | **341 g** | **396 g** |
| Flight time, 20 % kept | **26 min** | **24 min** | **20 min** | **24 min** | **21 min** | **17 min** |
| Power in hover | 53 W | 57 W | 66 W | 58 W | 66 W | 82 W |
| Electronics | 9 W | 10 W | 14 W | 9 W | 10 W | 10 W |
| Speed inside | 3 m/s | 2.5 m/s | 3 m/s | 3 m/s | 2.5 m/s | 3 m/s |
| Link | radio | radio | radio | radio | fibre, 300 m | fibre, 1000 m |

### Mass of each part, in grams

|  | Xot Scout | Xot Thermal | Xot Lidar | Xot Relay | Fil 300 | Fil 1000 |
|---|---|---|---|---|---|---|
| frame | 38 | 38 | 38 | 38 | 38 | 38 |
| motors | 38 | 38 | 38 | 38 | 38 | 38 |
| propellers | 6 | 6 | 6 | 6 | 6 | 6 |
| flight board | 14 | 14 | 14 | 14 | 14 | 14 |
| computer and depth camera | 32 | 32 | 32 | 32 | 32 | 32 |
| command radio | 5 | 5 | 5 | 5 | 5 | 5 |
| wiring | 10 | 10 | 10 | 10 | 10 | 10 |
| battery | 148 | 148 | 148 | 148 | 148 | 148 |
| mesh radio | 6 | 6 | 6 | – | – | – |
| thermal camera | – | 12 | – | – | – | – |
| solid state lidar | – | – | 45 | – | – | – |
| mesh radio, high power | – | – | – | 14 | – | – |
| folding antenna | – | – | – | 8 | – | – |
| fibre | – | – | – | – | 20 | 67 |
| reel | – | – | – | – | 12 | 20 |
| optical converter | – | – | – | – | 14 | 14 |
| short range radio | – | – | – | – | 4 | 4 |

### Method

- Propellers of 4 inches. Hover power from momentum theory, with a figure of merit of 0.55, 72 % for motor and controller, and 20 % on top as a cautious step.
- Battery of 36 Wh. 95 % is usable and 20 % of that is kept.
- Bare fibre of 250 um weighs **67 g for each kilometre**: glass of 125 um at 2.2 g/cm3 under a coating at 1.1 g/cm3.

## Carriers

|  | Duc 40 | Duc 240 |
|---|---|---|
| Minis on board | **40** | **240** |
| Cells | 36 | 216 |
| Take-off mass | **54 kg** | **254 kg** |
| Load: minis and Brancas | 17.6 kg | 91.3 kg |
| Fuel | 9 kg | 42 kg |
| Span | 3.8 m | 8.4 m |
| Stall speed, full | 15 m/s | 16.5 m/s |
| Speed at release | 20 m/s | 22 m/s |
| Time in the air | **51 min** | **81 min** |
| Thrust to install | 177 N | 679 N |

### Method

- Weight build-up: structure is 38 % of the take-off mass. Load uses the average radio mini, 315 g, the average Fil, 369 g, and Brancas of 2.4 kg.
- Release at 1.3 times the stall speed. Largest lift coefficient 1.2.
- Drag from lift over drag (Duc 40: 9, Duc 240: 11), fuel from the thrust-specific consumption of small turbines at part load (0.19 kg/N/h, 0.15 kg/N/h). 15 % of the fuel is kept.
- Assumed: figure of merit, efficiency, structure share, lift over drag, consumption, mass of the Branca.
