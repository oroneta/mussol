# Calculations

Written by `tools/size.mjs`. Change the numbers there and run `pnpm size`. Masses, times and speeds are **calculated**.

## Minis

|  | Xot Scout | Xot Thermal | Xot Lidar | Xot Relay | Fil 300 | Fil 1000 |
|---|---|---|---|---|---|---|
| Take-off mass | **182 g** | **191 g** | **214 g** | **192 g** | **219 g** | **312 g** |
| Flight time, 20 % kept | **19 min** | **17 min** | **14 min** | **17 min** | **14 min** | **14 min** |
| Power in hover | 34 W | 37 W | 44 W | 37 W | 45 W | 77 W |
| Electronics | 9 W | 10 W | 14 W | 9 W | 10 W | 10 W |
| Speed inside | 3 m/s | 2.5 m/s | 3 m/s | 3 m/s | 2.5 m/s | 3 m/s |
| Link | radio | radio | radio | radio | fibre, 300 m | fibre, 1000 m |

### Mass of each part, in grams

|  | Xot Scout | Xot Thermal | Xot Lidar | Xot Relay | Fil 300 | Fil 1000 |
|---|---|---|---|---|---|---|
| frame | 24 | 24 | 24 | 24 | 24 | 24 |
| motors | 26 | 26 | 26 | 26 | 26 | 26 |
| propellers | 4 | 4 | 4 | 4 | 4 | 4 |
| flight board | 9 | 9 | 9 | 9 | 9 | 9 |
| computer and depth camera | 26 | 26 | 26 | 26 | 26 | 26 |
| command radio | 4 | 4 | 4 | 4 | 4 | 4 |
| wiring | 6 | 6 | 6 | 6 | 6 | 6 |
| battery | 78 | 78 | 78 | 78 | 78 | 117 |
| mesh radio | 5 | 5 | 5 | – | – | – |
| thermal camera | – | 9 | – | – | – | – |
| solid state lidar | – | – | 32 | – | – | – |
| mesh radio, high power | – | – | – | 10 | – | – |
| folding antenna | – | – | – | 5 | – | – |
| fibre | – | – | – | – | 20 | 67 |
| reel | – | – | – | – | 9 | 16 |
| optical converter | – | – | – | – | 10 | 10 |
| short range radio | – | – | – | – | 3 | 3 |

### Method

- Propellers of 3 inches. Hover power from momentum theory, with a figure of merit of 0.55, 72 % for motor and controller, and 20 % on top as a cautious step.
- Battery of 18 Wh, and 27 Wh in Fil 1000. 95 % is usable and 20 % of that is kept.
- Bare fibre of 250 um weighs **67 g for each kilometre**: glass of 125 um at 2.2 g/cm3 under a coating at 1.1 g/cm3.

## Carriers

|  | Duc 40 | Duc 240 |
|---|---|---|
| Minis on board | **40** | **240** |
| Cells | 36 | 216 |
| Take-off mass | **47 kg** | **205 kg** |
| Load: minis, cassettes and Brancas | 14.9 kg | 74.8 kg |
| Fuel | 7 kg | 32 kg |
| Span | 4.4 m | 9.2 m |
| Stall speed, full | 14.3 m/s | 14.3 m/s |
| Speed at release | 19 m/s | 19 m/s |
| Time in the air | **61 min** | **97 min** |
| Thrust to install | 114 N | 430 N |
| Run to take off, full | 88 m | 106 m |
| Run to stop | 70 m | 70 m |

### Method

- Weight build-up: structure is 38 % of the take-off mass. Load uses the average radio mini, 195 g, the average Fil, 266 g, Brancas of 2.4 kg and cassettes of 2 kg.
- Release at 1.3 times the stall speed. Largest lift coefficient 0.9.
- Drag from lift over drag (Duc 40: 12, Duc 240: 14), fuel from the thrust-specific consumption of small turbines at part load (0.19 kg/N/h, 0.15 kg/N/h). 15 % of the fuel is kept.
- On the runway: level asphalt without wind, wheel friction of 0.04, and brakes of 2.6 m/s². ASSUMED, to be measured.
- Assumed: figure of merit, efficiency, structure share, lift over drag, consumption, mass of the Branca and of the cassette.
