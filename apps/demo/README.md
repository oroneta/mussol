# The demo

The control panel of Mussol on a simulated disaster. All of it runs in the browser.

```bash
pnpm dev      # http://127.0.0.1:5205
pnpm build    # static files in dist, for any web server and any path
```

`src/worker.ts` runs [the engine](../../packages/engine), `src/three` draws the map and the aircraft, and `src/pages` has the screens. Under **Try it** are the speed, the two sites and the things that can go wrong.
