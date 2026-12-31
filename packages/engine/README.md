# The engine

The swarm and its simulated world, in TypeScript and without dependencies.

```ts
import { Mission } from "@mussol/engine";

const m = new Mission({ site: "mine", seed: 7 });
m.start();
while (m.phase !== "done") m.step();
console.log(m.coverage, m.finds.length);
```

The same seed always gives the same mission. `pnpm test` flies whole missions and `pnpm bench` compares them with and without fibre. The rules are in [ARCHITECTURE.md](../../spec/ARCHITECTURE.md).
