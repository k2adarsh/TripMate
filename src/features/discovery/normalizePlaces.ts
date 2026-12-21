import { resolveCategoryFromOsmTags } from "@/features/discovery/overpassQuery";
import type { NearbyPlace } from "@/types/nearbyPlace";
import { calculateDistanceMeters, isValidCoordinates } from "@/utils/distance";

export type OverpassElementType = "node" | "way" | "relation";

export type RawOverpassElement = {
  type?: unknown;
  id?: unknown;
  lat?: unknown;
  lon?: unknown;
  center?: {
    lat?: unknown;
    lon?: unknown;
  };
  tags?: unknown;
};

export type RawOverpassResponse = {
  elements?: unknown;
  remark?: unknown;
};

const VALID_OSM_TYPES = new Set<OverpassElementType>(["node", "way", "relation"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalTrimmedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function extractStringTags(rawTags: unknown): Record<string, string | undefined> | null {
  if (!isPlainObject(rawTags)) return null;
  const tags: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(rawTags)) {
    if (typeof value === "string") {
      tags[key] = value;
    }
  }
  return tags;
}

function extractCoordinates(
  element: RawOverpassElement,
  osmType: OverpassElementType,
): { latitude: number; longitude: number } | null {
  const lat =
    osmType === "node"
      ? element.lat
      : isPlainObject(element.center)
        ? element.center.lat
        : element.lat;
  const lon =
    osmType === "node"
      ? element.lon
      : isPlainObject(element.center)
        ? element.center.lon
        : element.lon;

  if (typeof lat !== "number" || typeof lon !== "number") {
    return null;
  }
  if (!isValidCoordinates(lat, lon)) {
    return null;
  }

  return { latitude: lat, longitude: lon };
}

function buildAddress(tags: Record<string, string | undefined>): string | undefined {
  const fullAddress = optionalTrimmedString(tags["addr:full"]);
  if (fullAddress) return fullAddress;

  const houseNumber = optionalTrimmedString(tags["addr:housenumber"]);
  const street = optionalTrimmedString(tags["addr:street"]);
  const streetLine = [houseNumber, street].filter(Boolean).join(" ").trim();

  const locality =
    optionalTrimmedString(tags["addr:suburb"]) ??
    optionalTrimmedString(tags["addr:neighbourhood"]) ??
    optionalTrimmedString(tags["addr:district"]);
  const city =
    optionalTrimmedString(tags["addr:city"]) ??
    optionalTrimmedString(tags["addr:town"]) ??
    optionalTrimmedString(tags["addr:village"]);
  const postcode = optionalTrimmedString(tags["addr:postcode"]);

  const parts = [streetLine, locality, city, postcode].filter(
    (part): part is string => Boolean(part && part.length > 0),
  );

  return parts.length > 0 ? parts.join(", ") : undefined;
}

/**
 * Generates a deterministic, collision-free identifier across OSM nodes, ways, and relations.
 */
export function buildStableOsmPlaceId(osmType: OverpassElementType, osmId: number): string {
  return `osm-${osmType}-${osmId}`;
}

/**
 * Validates raw Overpass JSON structure and extracts valid elements.
 * Distinguishes valid empty responses from malformed payloads or Overpass runtime error remarks.
 *
 * @throws {Error} When the response structure is invalid or reports an Overpass runtime error.
 */
export function assertValidOverpassResponse(raw: unknown): RawOverpassElement[] {
  if (!isPlainObject(raw)) {
    throw new Error("Invalid Overpass API response: expected a JSON object.");
  }

  if (typeof raw.remark === "string" && raw.remark.trim()) {
    throw new Error(`Overpass API returned an error: ${raw.remark}`);
  }

  if (!Array.isArray(raw.elements)) {
    throw new Error("Invalid Overpass API response: missing 'elements' array.");
  }

  return raw.elements as RawOverpassElement[];
}

/**
 * Normalizes raw Overpass elements into validated, deduplicated NearbyPlace records
 * ordered by straight-line distance from the requested center coordinate.
 */
export function normalizeOverpassPlaces(
  rawResponse: unknown,
  originLatitude: number,
  originLongitude: number,
): NearbyPlace[] {
  const elements = assertValidOverpassResponse(rawResponse);
  const seenIds = new Set<string>();
  const places: NearbyPlace[] = [];
  let hasOsmElement = false;

  for (const element of elements) {
    if (!isPlainObject(element)) continue;

    const rawType = element.type;
    const rawId = element.id;

    if (typeof rawType !== "string" || !VALID_OSM_TYPES.has(rawType as OverpassElementType)) {
      continue;
    }
    const osmType = rawType as OverpassElementType;

    if (typeof rawId !== "number" || !Number.isInteger(rawId) || rawId <= 0) {
      continue;
    }

    hasOsmElement = true;
    const id = buildStableOsmPlaceId(osmType, rawId);
    if (seenIds.has(id)) {
      continue;
    }

    const tags = extractStringTags(element.tags);
    if (!tags) continue;

    const name = optionalTrimmedString(tags.name) ?? optionalTrimmedString(tags["name:en"]);
    if (!name) continue;

    const category = resolveCategoryFromOsmTags(tags);
    if (!category) continue;

    const coordinates = extractCoordinates(element, osmType);
    if (!coordinates) continue;

    const distanceMeters = calculateDistanceMeters(
      originLatitude,
      originLongitude,
      coordinates.latitude,
      coordinates.longitude,
    );

    const place: NearbyPlace = {
      id,
      osmId: rawId,
      osmType,
      name,
      category,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      distanceMeters,
    };

    const address = buildAddress(tags);
    const description =
      optionalTrimmedString(tags.description) ?? optionalTrimmedString(tags["short_description"]);
    const website =
      optionalTrimmedString(tags.website) ??
      optionalTrimmedString(tags["contact:website"]) ??
      optionalTrimmedString(tags.url);
    const phone =
      optionalTrimmedString(tags.phone) ??
      optionalTrimmedString(tags["contact:phone"]) ??
      optionalTrimmedString(tags["contact:mobile"]);
    const openingHours = optionalTrimmedString(tags.opening_hours);

    if (address) place.address = address;
    if (description) place.description = description;
    if (website) place.website = website;
    if (phone) place.phone = phone;
    if (openingHours) place.openingHours = openingHours;

    seenIds.add(id);
    places.push(place);
  }

  if (elements.length && !hasOsmElement) {
    throw new Error("Invalid Overpass API response: no recognizable OSM elements.");
  }
  return places.sort((a, b) => a.distanceMeters - b.distanceMeters || a.name.localeCompare(b.name));
}
