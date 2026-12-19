import type { ZoneId } from "../../shared/protocol";

export type LonLat = { lon: number; lat: number; name: string };

/** Local metres east and south, shared by the survey rasters, world and atlas. */
export function metres(lon: number, lat: number) {
  return { x: (lon + 81.25) * 78850, z: (44.99 - lat) * 111132 };
}

/** The cottage, café and vault are fictional. The cave is on its mapped side trail. */
export const PLACES = {
  // Map routes end at the front step, not inside the building.
  cottage: { lat: 44.99237909, lon: -81.25116212, name: "Kaylee's Cottage" },
  main: { lat: 44.9870126, lon: -81.2543754, name: "Main Street" },
  cafe: { lat: 44.9866875, lon: -81.2543997, name: "Main Street Café & Bakery" },
  beach: { lat: 44.9884703, lon: -81.2520292, name: "Lion's Head Beach Park" },
  marina: { lat: 44.9907019, lon: -81.2493532, name: "Lion's Head Marina" },
  lighthouse: { lat: 44.9906119, lon: -81.2481737, name: "Harbour Lighthouse" },
  bannister: { lat: 44.9939593, lon: -81.254312, name: "Bannister Hill" },
  cave: { lat: 44.995093, lon: -81.2529296, name: "Williams Cave" },
  trailhead: { lat: 44.9895771, lon: -81.2419467, name: "McCurdy Trailhead" },
  lookout: { lat: 45.0051062, lon: -81.2271377, name: "Lion's Head Lookout" },
  alcove: { lat: 45.0051442, lon: -81.2270577, name: "Cliff Alcove" },
} as const;

export type Site = keyof typeof PLACES;
export function site(key: Site) {
  const { lon, lat } = PLACES[key];
  return metres(lon, lat);
}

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
    class?: string;
    height?: number;
    source?: string;
    surface?: string;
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
