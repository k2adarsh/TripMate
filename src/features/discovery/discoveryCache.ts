import type { NearbyPlace } from "@/types/nearbyPlace";

export const DISCOVERY_CACHE_TTL_MS = 10 * 60 * 1000;
const STALE_GRACE_MS = 20 * 60 * 1000;
const MAX_CACHE_ENTRIES = 32;

type CacheEntry = {
  places: NearbyPlace[];
  expiresAt: number;
};

const responseCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<NearbyPlace[]>>();

/**
 * Builds a deterministic cache key from normalized coordinates and search radius.
 */
export function buildDiscoveryCacheKey(
  latitude: number,
  longitude: number,
  radiusMeters: number,
): string {
  return `${latitude},${longitude}:${radiusMeters}`;
}

/** Never extend freshness on a failed refresh or mask a failure with an empty list. */
export function getStalePlaces(key: string): NearbyPlace[] | undefined {
  const cached = responseCache.get(key);
  if (cached?.places.length && Date.now() < cached.expiresAt + STALE_GRACE_MS) {
    return cached.places;
  }
}

/**
 * Returns cached discovery results if present and unexpired, or shares/executes
 * a single in-flight loader per key to prevent duplicate simultaneous Overpass calls.
 */
export async function getOrLoadCachedPlaces(
  key: string,
  loader: () => Promise<NearbyPlace[]>,
  ttlMs: number = DISCOVERY_CACHE_TTL_MS,
): Promise<NearbyPlace[]> {
  const activeRequest = inflightRequests.get(key);
  if (activeRequest) {
    return activeRequest;
  }

  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.places;
  }

  const request = loader();
  inflightRequests.set(key, request);

  try {
    const places = await request;
    // A cache reset may have started a newer request for this same key.
    if (inflightRequests.get(key) !== request) return places;

    responseCache.delete(key);
    if (responseCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = responseCache.keys().next().value;
      if (oldestKey !== undefined) {
        responseCache.delete(oldestKey);
      }
    }

    responseCache.set(key, {
      places,
      expiresAt: Date.now() + ttlMs,
    });

    return places;
  } finally {
    if (inflightRequests.get(key) === request) inflightRequests.delete(key);
  }
}

export function clearDiscoveryCache(): void {
  responseCache.clear();
  inflightRequests.clear();
}

export function getDiscoveryCacheSize(): number {
  return responseCache.size;
}
