import type { NearbyPlaceCategory } from "@/types/nearbyPlace";
import { isValidCoordinates } from "@/utils/distance";

export const OVERPASS_API_URL = "https://maps.vk.com/osm/tools/overpass/api/interpreter";
export const OVERPASS_FALLBACK_URL = "https://maps.mail.ru/osm/tools/overpass/api/interpreter";
export const DEFAULT_SEARCH_RADIUS_METERS = 3000;
export const MAX_SEARCH_RADIUS_METERS = 5000;
export const OVERPASS_QUERY_TIMEOUT_SECONDS = 12;
const OVERPASS_MAX_BYTES = 64 * 1024 * 1024;
export const OVERPASS_REQUEST_TIMEOUT_MS = 30_000;
export const MAX_OVERPASS_RECORDS = 80;

export type OverpassTagRule = {
  key: "tourism" | "amenity" | "leisure" | "historic";
  value: string;
  category: NearbyPlaceCategory;
  description: string;
};

/**
 * Ordered list of OSM tag mappings.
 * More specific categories (Museums, Hotels, Restaurants, Cafes, Parks) are evaluated
 * before Attractions so dual-tagged places (e.g. tourism=museum + tourism=attraction)
 * retain their more specific category.
 */
export const OVERPASS_CATEGORY_RULES: readonly OverpassTagRule[] = [
  { key: "tourism", value: "museum", category: "Museums", description: "Museums" },
  { key: "tourism", value: "gallery", category: "Museums", description: "Art galleries" },
  { key: "tourism", value: "hotel", category: "Hotels", description: "Hotels" },
  { key: "tourism", value: "guest_house", category: "Hotels", description: "Guest houses" },
  { key: "tourism", value: "hostel", category: "Hotels", description: "Hostels" },
  { key: "tourism", value: "resort", category: "Hotels", description: "Resorts" },
  { key: "amenity", value: "restaurant", category: "Restaurants", description: "Restaurants" },
  { key: "amenity", value: "cafe", category: "Cafes", description: "Cafes" },
  { key: "leisure", value: "park", category: "Parks", description: "Public parks" },
  { key: "leisure", value: "garden", category: "Parks", description: "Public gardens" },
  { key: "tourism", value: "attraction", category: "Attractions", description: "Tourist attractions" },
  { key: "tourism", value: "viewpoint", category: "Attractions", description: "Scenic viewpoints" },
  { key: "historic", value: "monument", category: "Attractions", description: "Historic monuments" },
];

/**
 * Resolves a TripMate category from raw OSM element tags using OVERPASS_CATEGORY_RULES.
 */
export function resolveCategoryFromOsmTags(
  tags: Record<string, string | undefined>,
): NearbyPlaceCategory | null {
  for (const rule of OVERPASS_CATEGORY_RULES) {
    if (tags[rule.key] === rule.value) {
      return rule.category;
    }
  }
  return null;
}

/**
 * Validates coordinates and search radius, returning the normalized radius in metres.
 *
 * @throws {RangeError} When coordinates or radius fall outside allowed bounds.
 */
export function validateSearchParams(
  latitude: number,
  longitude: number,
  radiusMeters: number = DEFAULT_SEARCH_RADIUS_METERS,
): { latitude: number; longitude: number; radiusMeters: number } {
  if (!isValidCoordinates(latitude, longitude)) {
    throw new RangeError(
      "Invalid geographic coordinates: latitude must be between -90 and 90 and longitude between -180 and 180.",
    );
  }

  if (
    typeof radiusMeters !== "number" ||
    !Number.isFinite(radiusMeters) ||
    radiusMeters <= 0 ||
    radiusMeters > MAX_SEARCH_RADIUS_METERS
  ) {
    throw new RangeError(
      `Invalid search radius: expected a finite number > 0 and <= ${MAX_SEARCH_RADIUS_METERS} metres.`,
    );
  }

  return {
    latitude,
    longitude,
    radiusMeters,
  };
}

/**
 * Builds a bounded Overpass QL query retrieving named nodes, ways, and relations
 * within the configured radius around the target coordinate.
 * Find named elements in the radius once, then filter that set by tag.
 */
export function buildOverpassQuery(
  latitude: number,
  longitude: number,
  radiusMeters: number = DEFAULT_SEARCH_RADIUS_METERS,
): string {
  const params = validateSearchParams(latitude, longitude, radiusMeters);
  const formattedLat = Number(params.latitude.toFixed(6));
  const formattedLon = Number(params.longitude.toFixed(6));
  const boundedRadius = Math.max(1, Math.round(params.radiusMeters));

  const valuesByKey = new Map<OverpassTagRule["key"], string[]>();
  for (const rule of OVERPASS_CATEGORY_RULES) {
    const values = valuesByKey.get(rule.key) ?? [];
    values.push(rule.value);
    valuesByKey.set(rule.key, values);
  }

  const selectorClauses = Array.from(valuesByKey.entries())
    .map(([key, values]) => {
      const filter =
        values.length === 1
          ? `["${key}"="${values[0]}"]`
          : `["${key}"~"^(${values.join("|")})$"]`;
      return `  nwr.named${filter};`;
    })
    .join("\n");

  return [
    `[out:json][timeout:${OVERPASS_QUERY_TIMEOUT_SECONDS}][maxsize:${OVERPASS_MAX_BYTES}];`,
    `nwr(around:${boundedRadius},${formattedLat},${formattedLon})["name"]->.named;`,
    `(`,
    selectorClauses,
    `);`,
    `out center qt ${MAX_OVERPASS_RECORDS};`,
  ].join("\n");
}
