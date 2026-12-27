# Recitation checker

Builds what is in `public/recite`, which the site and the app on `/demo` both run. The built files are committed, so this is needed only to change or update the checker.

```bash
cd tools/recite
npm install --legacy-peer-deps
npm run models   # 42 MB from tilawa.dev, each file checked against its published sum
npm run build
```

- `worker.js` runs the checker. `src/lib/recite.ts` has the microphone and talks to it.
- Tilawa's own usage counts are switched off (`telemetry: false`).
- A newer model goes in a folder of its own (`v6` now), since browsers keep these files for a year.

Credits: [Tilawa](https://github.com/yazinsai/tilawa) by yazinsai (MIT), [ONNX Runtime](https://onnxruntime.ai) by Microsoft (MIT), and the Uthmani text of the [Tanzil Project](https://tanzil.net) (CC BY 3.0).
