import { haversineM } from "./geo";

/** Demo-region localities. Used to label a GPS fix without sending the reporter's location to a third-party geocoder. */
export const AREA_COORDS: Record<string, [number, number]> = {
  Koramangala: [12.9352, 77.6245], Indiranagar: [12.9784, 77.6408], Whitefield: [12.9698, 77.75], "Electronic City": [12.8452, 77.6602],
  Jayanagar: [12.9308, 77.5838], Malleshwaram: [13.0035, 77.5643], Hebbal: [13.0358, 77.597], Yelahanka: [13.1007, 77.5963],
  Banashankari: [12.9255, 77.5468], "HSR Layout": [12.9116, 77.6474], Marathahalli: [12.9591, 77.6974], "Silk Board": [12.9177, 77.6233],
  "KR Puram": [13.0074, 77.696], Majestic: [12.9767, 77.5713], Bellandur: [12.9304, 77.6784], Peenya: [13.0285, 77.5197],
  Rajajinagar: [12.9916, 77.553], Yeshwanthpur: [13.0285, 77.5409], "JP Nagar": [12.9063, 77.5857], Hennur: [13.039, 77.64],
};

/** "Near Koramangala" when within ~6 km of a known locality, otherwise undefined. */
export function nearestArea(lat: number, lng: number): string | undefined {
  let best: string | undefined; let d = Infinity;
  for (const [name, [a, b]] of Object.entries(AREA_COORDS)) { const m = haversineM(lat, lng, a, b); if (m < d) { d = m; best = name; } }
  return d < 6000 ? best : undefined;
}
