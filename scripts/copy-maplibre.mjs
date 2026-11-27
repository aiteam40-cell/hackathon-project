import fs from "node:fs";
const src = "node_modules/maplibre-gl/dist"; const dst = "public/maplibre";
fs.mkdirSync(dst, { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) fs.copyFileSync(`${src}/${f}`, `${dst}/${f}`);
