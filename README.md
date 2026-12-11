# LuzRD

**English.** Mobile app for crowdsourced power-outage reporting in the Dominican Republic. People report when the power goes out and when it comes back; the map shows the state of each block. Published on Google Play as `com.nathan.luzrd`.

This repository is a **portfolio snapshot of the mobile client**. The production database, server functions, and signing keys are not here. You can read the app. You cannot stand up the live service from this code.

**Español.** App para reportar y ver apagones en República Dominicana. El vecino marca que se fue la luz o que volvió, y el mapa muestra cómo está cada zona. Está publicada en Google Play (`com.nathan.luzrd`).

Este repositorio es una **muestra de portafolio del cliente móvil**. La base de datos de producción, las funciones del servidor y las llaves de firma no están incluidas. Se puede leer cómo está hecha la app. No se puede montar el servicio real con este código.

Play Store: https://play.google.com/store/apps/details?id=com.nathan.luzrd

## What a reviewer should open

| Piece | Where |
|---|---|
| Live outage map | `components/OutageMap.tsx` |
| One-tap report | `components/SeFueButton.tsx` |
| Reports, GPS, trust | `services/reports.ts` |
| Offline queue | `services/offlineQueue.ts` |
| Block grid (H3) | `lib/h3-grid.ts` |
| Home-screen widget | `widgets/android/MiZonaWidget.tsx` |
| Main screen | `app/(tabs)/index.tsx` |

## What the app does

- Map of outages, updated for the zone you are looking at.
- A report button (“¡SE FUE!” / “¡VOLVIÓ!”) that still queues the report when the phone is offline.
- Reports grouped on an H3 grid, so a block shares one status instead of a pile of raw GPS points.
- Push notifications and an Android home-screen widget for “my zone”.
- A background hint when the phone drops from charging on Wi-Fi to battery on cellular.
- A community tab: posts by sector, roles, and moderation.
- Maintenance cards for scheduled work.

Light Devil is a small in-app game behind a flag (`EXPO_PUBLIC_LIGHT_DEVIL_ENABLED`). It is off unless that variable is set.

## Stack

React Native, Expo Router, TypeScript, NativeWind, Google Maps, Supabase client, expo-notifications, expo-location, h3-js.

## Run

```bash
cp .env.example .env
npm install
npx expo start
```

Fill `.env` with a Supabase project of your own and put a Google Maps key in `app.json` if you want the map. This snapshot does not connect to the production backend.

## Layout

- `app/` — screens (Expo Router)
- `components/` — map, report button, community UI
- `services/` — reports, outages, offline queue, push
- `lib/` — grid, Supabase client, zone labels
- `widgets/` — Android home-screen widget

## License

All rights reserved. See [LICENSE](LICENSE). This code is here so a reviewer can evaluate the work.
