import type { ZoneId } from "../../shared/protocol";

export type LonLat = { lon: number; lat: number; name: string };

/** Published and corridor anchors. Bearings are computed from these, never typed twice. */
export const PLACES = {
  cottage: { lat: 44.98355, lon: -81.2558, name: "Kaylee's Cottage" },
  main: { lat: 44.98645, lon: -81.2516, name: "Main Street" },
  cafe: { lat: 44.9866, lon: -81.25115, name: "Main Street Café & Bakery" },
  beach: { lat: 44.98835, lon: -81.2517, name: "Lion's Head Beach Park" },
  marina: { lat: 44.990708, lon: -81.249501, name: "Lion's Head Marina" },
  lighthouse: { lat: 44.990551, lon: -81.248224, name: "Harbour Lighthouse" },
  bannister: { lat: 44.9877, lon: -81.2467, name: "Bannister Hill" },
  cave: { lat: 44.98815, lon: -81.2459, name: "Williams Cave" },
  lookout: { lat: 44.98949, lon: -81.24337, name: "Lion's Head Lookout" },
  alcove: { lat: 44.99035, lon: -81.2427, name: "Cliff Alcove" },
  cape: { lat: 45.055, lon: -81.21, name: "Cape Dundas" },
  cabot: { lat: 45.249, lon: -81.288, name: "Cabot Head" },
} as const;

export function bearingDegrees(from: LonLat, to: LonLat): number {
  const φ1 = (from.lat * Math.PI) / 180;
  const φ2 = (to.lat * Math.PI) / 180;
  const Δλ = ((to.lon - from.lon) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function compassBearing(from: LonLat, to: LonLat): number {
  return Math.round((bearingDegrees(from, to) + 360) % 360);
}

/** Magnetic declination near Lion's Head is about 9° west, so true north reads 009° on the compass. */
export const BEARINGS = {
  harbour: compassBearing(PLACES.marina, PLACES.lookout),
  trail: compassBearing(PLACES.cave, PLACES.alcove),
  stars: 9,
};

export function padBearing(value: number): string {
  return ((value % 360) + 360) % 360 === value
    ? value.toString().padStart(3, "0")
    : Math.round(((value % 360) + 360) % 360).toString().padStart(3, "0");
}

export function angleDelta(a: number, b: number): number {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

export type GeoFeature = {
  type: "Feature";
  properties: {
    kind: string;
    name?: string;
    id?: string;
    zone?: ZoneId;
  };
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "LineString"; coordinates: number[][] }
    | { type: "Point"; coordinates: number[] };
};

export type GeoCollection = {
  type: "FeatureCollection";
  name: string;
  note?: string;
  features: GeoFeature[];
};

export async function loadGeo(): Promise<GeoCollection | null> {
  try {
    const response = await fetch("/geo/lions-head.json");
    if (!response.ok) return null;
    return (await response.json()) as GeoCollection;
  } catch {
    return null;
  }
}

export const ZONE_LABEL: Record<ZoneId, string> = {
  cottage: "Kaylee's Cottage",
  downtown: "Main Street",
  marina: "Marina & Lighthouse",
  trail: "Bruce Trail",
  lookout: "Lion's Head Lookout",
};
