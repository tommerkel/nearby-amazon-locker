# Locker Finder

A small web app that uses the visitor's location to find nearby **Amazon Lockers** in Germany and shows their opening hours, distance and Google Maps directions.

> ⚠️ **Disclaimer:** This is an unofficial project and is **not affiliated with, endorsed by or supported by Amazon**. It uses an **undocumented internal Amazon.de endpoint** (`/location_selector/fetch_locations`) that may change, break or be blocked at any time. Use at your own risk and respect Amazon's terms of service.

## Features
- One-tap "Find lockers near me" using browser geolocation
- At least 6 nearest lockers (search widens automatically when needed)
- Today's status plus full weekly opening hours
- Turn-by-turn directions link to Google Maps

## How it works
The browser sends coordinates to a server function (`src/lib/lockers.functions.ts`), which calls the Amazon endpoint (it is not CORS-enabled), keeps only results with `accessPointType === "LOCKER"`, de-duplicates and sorts them by distance.

## Tech stack
TanStack Start (React 19, TanStack Router), Vite, Tailwind CSS v4, deployed on Cloudflare Workers.

## Getting started
```bash
bun install
bun run dev
```
Open http://localhost:8080 and allow location access.

## License
MIT
