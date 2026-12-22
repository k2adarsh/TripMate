# Nearby Places Discovery (OpenStreetMap & Overpass API)

TripMate retrieves real nearby places around a destination's geographic coordinates using OpenStreetMap (OSM) data via the public Overpass API.

## Architecture & Files

- `src/types/nearbyPlace.ts` — `NearbyPlace` and `NearbyPlaceCategory` data contracts.
- `src/services/nearbyPlacesService.ts` — Public `getNearbyPlaces(latitude, longitude, radiusMeters?)` entry point and `NearbyPlacesError` error wrapper.
- `src/features/discovery/overpassQuery.ts` — Coordinate/radius validation, supported OSM tag rules, and bounded Overpass QL query builder.
- `src/features/discovery/normalizePlaces.ts` — Validates raw Overpass JSON, extracts node/way/relation coordinates, generates stable IDs, removes duplicates, and computes straight-line distances.
- `src/features/discovery/placeFilters.ts` — Local category filtering, case-insensitive name search, nearest-distance sorting, filter reset, and result counting.
- `src/features/discovery/discoveryCache.ts` — In-memory TTL cache and in-flight request deduplication.
- `src/utils/distance.ts` — Coordinate validation and Haversine straight-line distance utility.

## Investigation and endpoint choice (#137)

In Expo Web on Chrome, the original `maps.mail.ru` POST for Prayagraj returned HTTP 504 with `Access-Control-Allow-Origin: *` while weather and search worked. A separate probe reported a busy Overpass dispatcher. The old endpoint also returned 200 on another run. This reproduced intermittent provider overload. It does not establish the cause of every fetch failure. Browsers can hide details of DNS, TLS and CORS failures.

The [OSM public instance list](https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances) permits project use of VK Maps. Its current endpoint returned JSON with browser CORS support. Private.coffee returned an HTML runtime error despite HTTP 200 during testing. The main overpass-api.de instance discourages interactive app traffic. Both VK Maps addresses returned 80 Manali elements with HTTP 200 and browser CORS enabled in a direct check. Either address can also return 504. They share a provider, so a provider-wide outage can affect both.

## Overpass Endpoint & Query Structure

- **Primary:** `https://maps.vk.com/osm/tools/overpass/api/interpreter`
- **Fallback:** `https://maps.mail.ru/osm/tools/overpass/api/interpreter`
- **Request:** Both addresses are configured in `overpassQuery.ts`. POST the URL-encoded `data` field with `Content-Type: application/x-www-form-urlencoded` and `Accept: application/json`. The client sets its own User-Agent. No custom headers or browser preflight are needed.
- **Default radius:** `3,000` metres
- **Maximum radius:** `5,000` metres
- **Timeouts & Limits:**
  - Server budget of 12 seconds and 64 MiB per query. Smaller resource requests can help with [Overpass load shedding](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html), but do not guarantee availability.
  - Client deadline of 30 seconds per attempt through response body reading, at most two sequential attempts (60 seconds of network wait). The deadline rejects the request and aborts the fetch even if the runtime ignores cancellation.
  - Returned record cap: `out center qt 80;`

Example generated Overpass QL query (rules grouped by OSM tag key to minimize spatial scan passes):

```overpass
[out:json][timeout:12][maxsize:67108864];
nwr(around:3000,32.2432,77.1892)["name"]->.named;
(
  nwr.named["tourism"~"^(museum|gallery|hotel|guest_house|hostel|resort|attraction|viewpoint)$"];
  nwr.named["amenity"~"^(restaurant|cafe)$"];
  nwr.named["leisure"~"^(park|garden)$"];
  nwr.named["historic"="monument"];
);
out center qt 80;
```

Using `nwr(...)` handles OpenStreetMap **nodes**, **ways**, and **relations** in one bounded union. `out center qt 80;` returns `lat`/`lon` for nodes and `center: { lat, lon }` for area/polyline ways and relations without downloading full node geometries. [Quadtile order](https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL#out) avoids sorting by OSM ID. The app sorts the returned subset by distance. The cap means the subset may differ from ID order and cannot guarantee the nearest 80 in a dense area.

## Supported Categories

`resolveCategoryFromOsmTags` evaluates rules in priority order so dual-tagged elements keep their most specific TripMate category:

| TripMate Category | Supported OSM Tags |
| --- | --- |
| `Museums` | `tourism=museum`, `tourism=gallery` |
| `Hotels` | `tourism=hotel`, `tourism=guest_house`, `tourism=hostel`, `tourism=resort` |
| `Restaurants` | `amenity=restaurant` |
| `Cafes` | `amenity=cafe` |
| `Parks` | `leisure=park`, `leisure=garden` |
| `Attractions` | `tourism=attraction`, `tourism=viewpoint`, `historic=monument` |

## Data Normalization & Accuracy

- Records missing a valid `type` (`node`, `way`, or `relation`), positive integer `id`, valid coordinates, supported category, or usable `name` (falling back to `name:en`) are skipped.
- If every record in a non-empty response is unusable, discovery returns `INVALID_RESPONSE` without updating the cache. Mixed responses retain usable places. Only `elements: []` is cached as an empty result.
- Duplicate elements returned across multiple tag selectors are removed using the composite OSM identity (`osmType` + `osmId`).
- Optional metadata (`address`, `description`, `website`, `phone`, `openingHours`) is populated strictly from existing OSM tags (`addr:*`, `description`, `short_description`, `website`, `contact:website`, `url`, `phone`, `contact:phone`, `contact:mobile`, `opening_hours`).
- Synthetic values such as ratings, reviews, prices, images, availability, or travel times are never invented.

## Stable Place IDs

Because OpenStreetMap numeric IDs are only unique per element type (a node and a way can share the same `osmId`), TripMate assigns deterministic IDs in the format:

- `osm-node-<id>`
- `osm-way-<id>`
- `osm-relation-<id>`

Never rely on array indices or randomly generated IDs for saved places or navigation routes.

## Distance Calculation

`calculateDistanceMeters` in `src/utils/distance.ts` uses the **Haversine formula** over a spherical Earth radius of `6,371,000` metres:

- Returns `distanceMeters` in metres with full floating-point precision (no premature rounding).
- Returns `0` for identical coordinates and supports valid negative southern/western coordinates.
- Represents **approximate straight-line geographic distance** between coordinates — UI screens must **not** label this figure as walking or driving distance.

## Caching, Filtering & Error Handling

- **Cache:** Up to 32 successful responses, keyed by exact latitude, longitude and radius. Fresh for ten minutes. During the next twenty minutes a failed refresh (network, timeout, 429 or 5xx) can reuse a non-empty result for that key. This does not renew its lifetime. A successful empty result replaces older data. Errors never become cache entries.
- **Navigation:** Retry on Home or Explore refreshes all mounted views of the same destination, coordinates and radius. The service shares the pending request, including any fallback. Switching destinations or unmounting removes the retry listener. The request key and sequence guard hide previous destinations and ignore late responses.
- **Failures:** `NETWORK_ERROR` for transport failures, `TIMEOUT` for the client deadline, HTTP 408/504 or a timeout remark, `SERVER_ERROR` for other unsuccessful statuses except 429, and `INVALID_RESPONSE` for unreadable or malformed data and other non-empty remarks. Only valid results can produce a no-matches state.
- **Recovery:** On a network error, timeout or HTTP 5xx, prefer recent results for the same key. Otherwise make one request to the fallback address inside the same shared operation. A valid empty list, invalid data, HTTP 429 or other 4xx except 408 does not trigger fallback. After both attempts fail, use Retry. The browser Network panel will still show a failed primary request even if recovery succeeds.
- **Rate limits:** HTTP 429 returns `RATE_LIMITED`. Uncached requests pause across destinations until the readable `Retry-After` date or delay, defaulting to 30 seconds when unavailable. Retry is manual. Fresh cached results remain available.
- **Local filtering:** `filterPlaces`, `filterPlacesByCategory`, `searchPlacesByName`, `sortPlacesByDistance`, and `clearPlaceFilters` operate solely on already retrieved `NearbyPlace[]` arrays and never trigger API calls.

## Consuming the Service in UI Screens

```ts
import { getNearbyPlaces } from "@/services/nearbyPlacesService";
import { clearPlaceFilters, filterPlaces } from "@/features/discovery/placeFilters";

const rawPlaces = await getNearbyPlaces(32.2432, 77.1892, 3000);
const { places, count } = filterPlaces(rawPlaces, {
  category: "Cafes",
  searchQuery: "johnson",
});

// Resetting filters locally without any API request:
const reset = filterPlaces(rawPlaces, clearPlaceFilters());
```

## Required OpenStreetMap Attribution

Any screen displaying `NearbyPlace` data must include visible OpenStreetMap attribution in compliance with the OpenStreetMap copyright and Open Database License (ODbL):

> Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL)

## Checking recovery

Run `npx tsc --noEmit` and `npx expo start`. Open the web app and filter browser Network requests by `interpreter`.

1. Select Prayagraj, open Explore and check that the same results appear without a second POST. Switch to Manali (Himachal Pradesh), Mumbai, New Delhi and Jaipur. Check that the previous city's places disappear while loading.
2. Open Explore, return to Home, wait for search suggestions, go offline and select a destination. Restore connectivity and press Retry on Home. Explore should show the same places without a second tap or request. Repeat with Try again on Explore and check Home.
3. Block only the primary address in browser DevTools and select an uncached destination. Check for one fallback POST and confirm that opening Explore reuses the result. Remove the block.
4. Repeat on a device when available. Native networking does not enforce browser CORS. Provider capacity and network reachability still vary.

## Known Limitations

- **OSM coverage varies by region:** Sparse regions may omit optional metadata (`address`, `openingHours`, `phone`, `website`), or classify landmarks under less common tags.
- **Result cap:** Responses are capped at `80` elements per query so mobile payloads stay small and fast. In dense city centers, places beyond the first 80 Overpass elements are omitted unless a smaller radius is queried.
- **Public Overpass rate limits:** Heavy concurrent traffic from shared IPs can return HTTP `429`; future production scaling should route queries through a dedicated backend or managed Overpass instance.
- **Session-scoped cache:** `discoveryCache.ts` stores results in memory for the current app session only.
