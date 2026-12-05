import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { findLockers, type Locker } from "../lib/lockers.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Locker Finder – Amazon Lockers near you" },
      { name: "description", content: "Find Amazon Lockers near your location with opening hours." },
      { property: "og:title", content: "Locker Finder – Amazon Lockers near you" },
      { property: "og:description", content: "Find Amazon Lockers near your location with opening hours." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const DAY_LABEL: Record<string, string> = {
  MONDAY: "Mon", TUESDAY: "Tue", WEDNESDAY: "Wed", THURSDAY: "Thu",
  FRIDAY: "Fri", SATURDAY: "Sat", SUNDAY: "Sun",
};

function Index() {
  const find = useServerFn(findLockers);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const search = useMutation({ mutationFn: find });

  const locate = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Your browser can't share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        search.mutate({ data: { latitude: pos.coords.latitude, longitude: pos.coords.longitude } });
      },
      () => {
        setLocating(false);
        setGeoError("We couldn't get your location. Please allow location access and try again.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const busy = locating || search.isPending;
  const result = search.data;
  const error = geoError ?? result?.error ?? (search.isError ? "Something went wrong. Please try again." : null);

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-4">
          <span className="text-2xl font-bold tracking-tight">locker</span>
          <span className="text-2xl font-bold text-accent">finder</span>
        </div>
      </header>
      <section className="bg-secondary text-secondary-foreground">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <h1 className="text-3xl font-bold sm:text-4xl">Amazon Lockers near you</h1>
          <p className="mt-2 max-w-xl text-secondary-foreground/80">
            Share your location and we'll show the closest lockers with their opening hours.
          </p>
          <button
            onClick={locate}
            disabled={busy}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-semibold text-accent-foreground shadow-sm transition hover:brightness-95 disabled:opacity-60"
          >
            {locating ? "Getting your location…" : search.isPending ? "Searching lockers…" : "Find lockers near me"}
          </button>
        </div>
      </section>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-destructive">
            {error}
          </p>
        )}
        {result && !result.error && result.lockers.length === 0 && (
          <p className="text-muted-foreground">No Amazon Lockers found near you.</p>
        )}
        {result && result.lockers.length > 0 && (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{result.lockers.length} lockers found</p>
            <ul className="grid gap-4 sm:grid-cols-2">
              {result.lockers.map((l) => <LockerCard key={l.id} locker={l} />)}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}

function LockerCard({ locker }: { locker: Locker }) {
  const today = DAYS[new Date().getDay()] ?? "";
  const todayHours = locker.operationalInfo.find((o) => o.day === today)?.hours;
  const closedToday = !todayHours || todayHours.toUpperCase() === "CLOSED";
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${locker.latitude},${locker.longitude}`;
  return (
    <li className="flex flex-col rounded-lg border bg-card p-5 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h2 className="min-w-0 font-semibold text-card-foreground">{locker.name}</h2>
        <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
          {locker.distance}
        </span>
      </div>
      <address className="mt-2 text-sm not-italic text-muted-foreground">
        {[locker.addressLine1, locker.addressLine2].filter(Boolean).join(", ")}
        <br />
        {locker.postalCode} {locker.city}
      </address>
      <p className={`mt-3 text-sm font-medium ${closedToday ? "text-destructive" : "text-success"}`}>
        Today: {closedToday ? "Closed" : todayHours}
      </p>
      <div className="mt-3 border-t pt-3">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Opening hours</h3>
        {locker.operationalInfo.length > 0 ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-sm">
            {locker.operationalInfo.map((o) => (
              <div key={o.day} className={`contents ${o.day === today ? "font-semibold" : ""}`}>
                <dt>{DAY_LABEL[o.day] ?? o.day}</dt>
                <dd>{o.hours.toUpperCase() === "CLOSED" ? "Closed" : o.hours}</dd>
              </div>
            ))}
          </dl>
        ) : (
          locker.standardHours.map((h) => (
            <p key={h.dateString} className="text-sm">{h.dateString} {h.hoursString}</p>
          ))
        )}
      </div>
      <a href={maps} target="_blank" rel="noreferrer" className="mt-4 text-sm font-semibold text-link hover:underline">
        Directions in Google Maps →
      </a>
    </li>
  );
}
