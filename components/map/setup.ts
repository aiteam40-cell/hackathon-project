import { setWorkerUrl } from "maplibre-gl";

// Turbopack cannot bundle MapLibre's worker; serve it from /public (copied by scripts/copy-maplibre.mjs).
if (typeof window !== "undefined") setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
