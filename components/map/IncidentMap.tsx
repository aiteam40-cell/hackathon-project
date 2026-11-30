"use client";
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import type { Point } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import "./setup";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { OSM_STYLE } from "./style";
import { BENGALURU, CATEGORIES, PRIORITIES, RESOURCE_TYPES, RESOURCE_STATUSES } from "@/lib/constants";
import type { Assignment, Incident, Resource } from "@/lib/types";

interface Props {
  incidents: Incident[];
  resources?: Resource[];
  assignments?: Assignment[];
  selectedId?: string | null;
  highlight?: Set<string>;
  onSelect?: (id: string) => void;
  focus?: { lat: number; lng: number; zoom?: number };
  heatmap?: boolean;
  heatIncidents?: Incident[];
  /** Area-wide zones: "suggested" (AI proposal, dashed amber) or "confirmed" (solid red). */
  areas?: { id: string; lat: number; lng: number; radiusM: number; status: "suggested" | "confirmed"; label: string }[];
  className?: string;
}

/** Geographic circle as a polygon (64 points) for drawing a radius in metres. */
function circle(lat: number, lng: number, r: number): number[][] {
  const pts: number[][] = [];
  for (let k = 0; k <= 64; k++) { const a = (k / 64) * Math.PI * 2; pts.push([lng + (r / (111320 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a), lat + (r / 110540) * Math.sin(a)]); }
  return pts;
}

const style = { ...OSM_STYLE, glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf" };
const catMatch: unknown[] = ["match", ["get", "cat"], ...Object.entries(CATEGORIES).flatMap(([k, v]) => [k, v.color]), "#91A0B8"];

function resIcon(color: string): ImageData {
  const c = document.createElement("canvas"); c.width = c.height = 36; const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff"; x.beginPath(); x.roundRect(2, 2, 32, 32, 9); x.fill();
  x.fillStyle = color; x.beginPath(); x.roundRect(5, 5, 26, 26, 7); x.fill();
  x.fillStyle = "#fff"; x.fillRect(16, 10, 4, 16); x.fillRect(10, 16, 16, 4);
  return x.getImageData(0, 0, 36, 36);
}

export default function IncidentMap({ incidents, resources = [], assignments = [], selectedId, highlight, onSelect, focus, heatmap = false, heatIncidents, areas = [], className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect); select.current = onSelect;
  const pulsed = useRef<Set<string>>(new Set());
  const { theme } = useTheme();

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style, center: [BENGALURU.lng, BENGALURU.lat], zoom: BENGALURU.zoom, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.once("style.load", () => {
      for (const [t, v] of Object.entries(RESOURCE_TYPES)) m.addImage(`res-${t}`, resIcon(v.color));
      const empty = { type: "FeatureCollection" as const, features: [] };
      m.addSource("areas", { type: "geojson", data: empty });
      m.addLayer({ id: "areas-fill", type: "fill", source: "areas", paint: { "fill-color": ["match", ["get", "status"], "confirmed", "#FF4757", "#FFB547"], "fill-opacity": 0.22 } });
      m.addLayer({ id: "areas-line", type: "line", source: "areas", paint: { "line-color": ["match", ["get", "status"], "confirmed", "#FF4757", "#FFB547"], "line-width": 3, "line-dasharray": [3, 2] } });
      m.addLayer({ id: "areas-label", type: "symbol", source: "areas", layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-transform": "uppercase", "text-letter-spacing": 0.08, "symbol-placement": "line", "text-offset": [0, -0.8] }, paint: { "text-color": ["match", ["get", "status"], "confirmed", "#FF7B88", "#FFC56B"], "text-halo-color": "rgba(0,0,0,.6)", "text-halo-width": 1.2 } });
      m.addSource("routes", { type: "geojson", data: empty });
      m.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": "#4389FF", "line-width": 2, "line-dasharray": [2, 2], "line-opacity": 0.8 } });
      m.addSource("heat", { type: "geojson", data: empty });
      m.addLayer({ id: "heat", type: "heatmap", source: "heat", layout: { visibility: "none" }, paint: {
        "heatmap-weight": ["get", "w"], "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 9, 1.4, 14, 3], "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 9, 30, 14, 64], "heatmap-opacity": 0.9,
        "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(67,137,255,0)", 0.2, "rgba(67,137,255,0.45)", 0.45, "rgba(37,201,149,0.65)", 0.7, "rgba(255,181,71,0.8)", 1, "rgba(255,71,87,0.95)"] } });
      m.addSource("incidents", { type: "geojson", data: empty, cluster: true, clusterRadius: 44, clusterMaxZoom: 13 });
      m.addLayer({ id: "clusters", type: "circle", source: "incidents", filter: ["has", "point_count"], paint: { "circle-color": "#172338", "circle-stroke-color": "#4389FF", "circle-stroke-width": 2, "circle-radius": ["step", ["get", "point_count"], 16, 5, 20, 15, 26] } });
      m.addLayer({ id: "cluster-count", type: "symbol", source: "incidents", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Regular"], "text-size": 12 }, paint: { "text-color": "#F5F7FC" } });
      m.addLayer({ id: "halo", type: "circle", source: "incidents", filter: ["all", ["!", ["has", "point_count"]], ["==", ["get", "pr"], "P0"]], paint: { "circle-radius": 20, "circle-color": "rgba(255,71,87,0.18)", "circle-stroke-color": "#FF4757", "circle-stroke-width": 1, "circle-stroke-opacity": 0.6 } });
      m.addLayer({ id: "points", type: "circle", source: "incidents", filter: ["!", ["has", "point_count"]], paint: { "circle-color": catMatch as never, "circle-radius": ["match", ["get", "pr"], "P0", 11, "P1", 9, "P2", 8, 7], "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
      m.addLayer({ id: "selected", type: "circle", source: "incidents", filter: ["==", ["get", "id"], ""], paint: { "circle-radius": 17, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#F5F7FC", "circle-stroke-width": 2.5 } });
      m.addSource("resources", { type: "geojson", data: empty });
      m.addLayer({ id: "resources", type: "symbol", source: "resources", layout: { "icon-image": ["get", "img"], "icon-size": 0.6, "icon-allow-overlap": true } });
      setReady(true);
    });
    m.on("click", "points", (e) => { const f = e.features?.[0]; if (f) select.current?.(f.properties!.id as string); });
    m.on("click", "clusters", async (e) => {
      const f = e.features?.[0]; if (!f) return;
      const z = await (m.getSource("incidents") as GeoJSONSource).getClusterExpansionZoom(f.properties!.cluster_id);
      m.easeTo({ center: (f.geometry as Point).coordinates as [number, number], zoom: z + 0.5 });
    });
    m.on("click", "resources", (e) => {
      const f = e.features?.[0]; if (!f) return; const p = f.properties!;
      new maplibregl.Popup({ closeButton: false, offset: 14 }).setLngLat((f.geometry as Point).coordinates as [number, number])
        .setHTML(`<strong>${p.name}</strong><br/><span style="color:#91A0B8">${p.type} · ${p.status}</span><br/><span style="color:#FFB547;font-size:10px">POSITION SIMULATED (DEMO)</span>`).addTo(m);
    });
    for (const l of ["points", "clusters", "resources"]) { m.on("mouseenter", l, () => (m.getCanvas().style.cursor = "pointer")); m.on("mouseleave", l, () => (m.getCanvas().style.cursor = "")); }
    map.current = m;
    const ro = new ResizeObserver(() => m.resize()); ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; setReady(false); };
  }, []);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    (m.getSource("incidents") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: incidents.map((i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [i.lng, i.lat] }, properties: { id: i.id, cat: i.category, pr: i.priority, ref: i.ref } })) });
  }, [incidents, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    (m.getSource("areas") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: areas.map((a) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: [circle(a.lat, a.lng, a.radiusM)] }, properties: { id: a.id, status: a.status, label: a.label } })) });
    if (m.getLayer("areas-line")) m.setPaintProperty("areas-line", "line-dasharray", areas.some((a) => a.status === "confirmed") && !areas.some((a) => a.status === "suggested") ? [1, 0] : [3, 2]);
  }, [areas, ready]);

  // In dark mode the canvas is colour-inverted (see globals.css .map-dark), so pre-compensate the zone colours
  // to still read as amber (AI suggestion) and red (confirmed) on screen.
  useEffect(() => {
    const m = map.current; if (!m || !ready || !m.getLayer("areas-fill")) return;
    const dark = theme === "dark";
    const [amber, red] = dark ? ["#98391a", "#a5205f"] : ["#F59E0B", "#E11D48"];
    const col = ["match", ["get", "status"], "confirmed", red, amber];
    m.setPaintProperty("areas-fill", "fill-color", col as never);
    m.setPaintProperty("areas-line", "line-color", col as never);
    m.setPaintProperty("areas-label", "text-color", (dark ? ["match", ["get", "status"], "confirmed", "#5a0a2f", "#4a1c05"] : col) as never);
    m.setPaintProperty("areas-label", "text-halo-color", dark ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.85)");
  }, [theme, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    const W = { P0: 1, P1: 0.7, P2: 0.4, P3: 0.2 };
    (m.getSource("heat") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: (heatIncidents ?? incidents).map((i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [i.lng, i.lat] }, properties: { w: W[i.priority] } })) });
  }, [heatIncidents, incidents, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    m.setLayoutProperty("heat", "visibility", heatmap ? "visible" : "none");
    for (const l of ["clusters", "cluster-count", "halo"]) m.setLayoutProperty(l, "visibility", heatmap ? "none" : "visible");
    m.setPaintProperty("points", "circle-opacity", heatmap ? 0.55 : 1);
  }, [heatmap, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    (m.getSource("resources") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: resources.map((r) => ({ type: "Feature", geometry: { type: "Point", coordinates: [r.lng, r.lat] }, properties: { id: r.id, name: r.name, img: `res-${r.type}`, type: RESOURCE_TYPES[r.type].label, status: RESOURCE_STATUSES[r.status].label } })) });
    const lines = assignments.filter((a) => ["assigned", "en_route"].includes(a.status)).flatMap((a) => {
      const r = resources.find((x) => x.id === a.resourceId); const i = incidents.find((x) => x.id === a.incidentId);
      return r && i ? [{ type: "Feature" as const, geometry: { type: "LineString" as const, coordinates: [[r.lng, r.lat], [i.lng, i.lat]] }, properties: {} }] : [];
    });
    (m.getSource("routes") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: lines });
  }, [resources, assignments, incidents, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    m.setFilter("selected", ["==", ["get", "id"], selectedId ?? ""]);
    const i = incidents.find((x) => x.id === selectedId);
    if (i) m.easeTo({ center: [i.lng, i.lat], zoom: Math.max(m.getZoom(), 13.5), duration: 600 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready || !focus) return;
    m.easeTo({ center: [focus.lng, focus.lat], zoom: focus.zoom ?? 14, duration: 500 });
  }, [focus, ready]);

  useEffect(() => {
    const m = map.current; if (!m || !ready || !highlight) return;
    for (const id of highlight) {
      const i = incidents.find((x) => x.id === id);
      if (!i || i.priority !== "P0" || pulsed.current.has(id)) continue;
      pulsed.current.add(id);
      const d = document.createElement("div"); d.style.cssText = "width:26px;height:26px;position:relative;pointer-events:none"; d.innerHTML = '<span class="pulse-ring"></span>';
      const mk = new maplibregl.Marker({ element: d }).setLngLat([i.lng, i.lat]).addTo(m);
      setTimeout(() => mk.remove(), 5500);
    }
  }, [highlight, incidents, ready]);

  return (
    <div className={cn("relative", className)}>
      <div ref={el} className="map-dark h-full w-full" role="application" aria-label="Live incident map" />
      {!ready && <div className="skeleton absolute inset-0 rounded-none" aria-hidden />}
    </div>
  );
}

export function MapLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
      {Object.entries(CATEGORIES).slice(0, 7).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label.split(" ")[0]}</span>)}
      <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-fg/70" />Responders (simulated)</span>
      <span style={{ color: PRIORITIES.P0.color }}>◎ P0</span>
    </div>
  );
}
