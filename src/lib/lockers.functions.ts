import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type Locker = {
  id: string;
  name: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  distance: string;
  latitude: number;
  longitude: number;
  standardHours: { dateString: string; hoursString: string }[];
  operationalInfo: { day: string; hours: string }[];
};

type RawLocation = {
  id?: string;
  name?: string;
  addressLine1?: string;
  addressLine2?: string;
  postalCode?: string;
  city?: string;
  distance?: string;
  accessPointType?: string;
  location?: { latitude?: number; longitude?: number };
  standardHours?: { dateString?: string; hoursString?: string }[] | null;
  operationalInfo?: { operationalDayOfWeek?: string; operationalHours?: string }[] | null;
};

export const findLockers = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ lockers: Locker[]; error?: string }> => {
    const origin = { lat: data.latitude, lng: data.longitude };
    const found = new Map<string, Locker>();
    const first = await fetchAt(origin.lat, origin.lng);
    if (first === null) return { lockers: [], error: "Couldn't reach Amazon. Please try again." };
    for (const l of first) found.set(l.id, l);
    // Amazon returns only the 20 nearest pickup points of any type; widen the search
    // in rings of offset points until we have at least MIN_RESULTS lockers.
    for (const km of [1.5, 3, 6]) {
      if (found.size >= MIN_RESULTS) break;
      const dLat = km / 111;
      const dLng = km / (111 * Math.cos((origin.lat * Math.PI) / 180));
      const points = [[dLat, 0], [-dLat, 0], [0, dLng], [0, -dLng]] as const;
      const results = await Promise.all(points.map(([a, b]) => fetchAt(origin.lat + a, origin.lng + b)));
      for (const r of results) for (const l of r ?? []) if (!found.has(l.id)) found.set(l.id, l);
    }
    const lockers = [...found.values()]
      .map((l) => ({ l, m: distanceMeters(origin.lat, origin.lng, l.latitude, l.longitude) }))
      .sort((x, y) => x.m - y.m)
      .map(({ l, m }) => ({ ...l, distance: m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km` }));
    return { lockers };
  });

const MIN_RESULTS = 6;

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchAt(latitude: number, longitude: number): Promise<Locker[] | null> {
    const url = new URL("https://www.amazon.de/location_selector/fetch_locations");
    const params: Record<string, string> = {
      clientId: "amazon_de_add_to_addressbook_mkt_mobile",
      countryCode: "DE",
      sortType: "NEAREST",
      userBenefit: "false",
      showFreeShippingLabel: "false",
      showPromotionDetail: "false",
      showAvailableLocations: "false",
      latitude: String(latitude),
      longitude: String(longitude),
    };
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
      });
      if (!res.ok) {
        console.error("Amazon lookup failed", res.status);
        return null;
      }
      const json = (await res.json()) as { locationList?: RawLocation[] };
      const lockers = (json.locationList ?? [])
        .filter((l) => l.accessPointType === "LOCKER")
        .map((l) => ({
          id: l.id ?? "",
          name: l.name ?? "Amazon Locker",
          addressLine1: l.addressLine1 ?? "",
          addressLine2: l.addressLine2 ?? "",
          postalCode: l.postalCode ?? "",
          city: l.city ?? "",
          distance: l.distance ?? "",
          latitude: l.location?.latitude ?? 0,
          longitude: l.location?.longitude ?? 0,
          standardHours: (l.standardHours ?? []).map((h) => ({
            dateString: h.dateString ?? "",
            hoursString: h.hoursString ?? "",
          })),
          operationalInfo: (l.operationalInfo ?? []).map((o) => ({
            day: o.operationalDayOfWeek ?? "",
            hours: o.operationalHours ?? "",
          })),
        }));
      return lockers;
    } catch (e) {
      console.error("Amazon lookup error", e);
      return null;
    }
}
