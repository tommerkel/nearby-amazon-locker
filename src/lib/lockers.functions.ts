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
    const url = new URL("https://www.amazon.de/location_selector/fetch_locations");
    const params: Record<string, string> = {
      clientId: "amazon_de_add_to_addressbook_mkt_mobile",
      countryCode: "DE",
      sortType: "NEAREST",
      userBenefit: "false",
      showFreeShippingLabel: "false",
      showPromotionDetail: "false",
      showAvailableLocations: "false",
      latitude: String(data.latitude),
      longitude: String(data.longitude),
    };
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
      });
      if (!res.ok) {
        console.error("Amazon lookup failed", res.status);
        return { lockers: [], error: "Amazon didn't answer. Please try again." };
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
      return { lockers };
    } catch (e) {
      console.error("Amazon lookup error", e);
      return { lockers: [], error: "Couldn't reach Amazon. Please try again." };
    }
  });
