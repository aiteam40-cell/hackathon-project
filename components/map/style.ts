import type { StyleSpecification } from "maplibre-gl";

/** OpenStreetMap raster tiles (dark-tinted via CSS filter on the canvas). */
export const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap contributors" } },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};
