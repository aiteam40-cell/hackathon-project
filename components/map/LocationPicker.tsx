"use client";
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./setup";
import { OSM_STYLE } from "./style";
import { BENGALURU } from "@/lib/constants";

export default function LocationPicker({ lat, lng, set, onPick }: { lat: number; lng: number; set: boolean; onPick: (lat: number, lng: number) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const cb = useRef(onPick); cb.current = onPick;

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style: OSM_STYLE, center: [lng || BENGALURU.lng, lat || BENGALURU.lat], zoom: set ? 15 : 11, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("click", (e) => cb.current(e.lngLat.lat, e.lngLat.lng));
    map.current = m;
    const ro = new ResizeObserver(() => m.resize()); ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; marker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current; if (!m || !set) return;
    if (!marker.current) {
      marker.current = new maplibregl.Marker({ color: "#FF4757", draggable: true }).setLngLat([lng, lat]).addTo(m);
      marker.current.on("dragend", () => { const p = marker.current!.getLngLat(); cb.current(p.lat, p.lng); });
    } else marker.current.setLngLat([lng, lat]);
    m.easeTo({ center: [lng, lat], zoom: Math.max(m.getZoom(), 15), duration: 400 });
  }, [lat, lng, set]);

  return <div ref={el} className="map-dark h-64 w-full overflow-hidden rounded-lg border border-line" role="application" aria-label="Map: click to set the incident location" />;
}
