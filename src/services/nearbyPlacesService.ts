import {
  buildDiscoveryCacheKey,
  getOrLoadCachedPlaces,
  getStalePlaces,
} from "@/features/discovery/discoveryCache";
import { normalizeOverpassPlaces } from "@/features/discovery/normalizePlaces";
import {
  buildOverpassQuery,
  DEFAULT_SEARCH_RADIUS_METERS,
  OVERPASS_API_URL,
  OVERPASS_FALLBACK_URL,
  OVERPASS_REQUEST_TIMEOUT_MS,
  validateSearchParams,
} from "@/features/discovery/overpassQuery";
import type { NearbyPlace } from "@/types/nearbyPlace";

export type NearbyPlacesErrorCode =
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "INVALID_RESPONSE";

export class NearbyPlacesError extends Error {
  readonly code: NearbyPlacesErrorCode;
  readonly status?: number;

  constructor(message: string, code: NearbyPlacesErrorCode, status?: number) {
    super(message);
    this.name = "NearbyPlacesError";
    this.code = code;
    this.status = status;
  }
}

let rateLimitedUntil = 0;

function rateLimitError() {
  const seconds = Math.ceil((rateLimitedUntil - Date.now()) / 1000);
  return new NearbyPlacesError(
    `Too many nearby places requests. Try again in ${seconds} seconds.`,
    "RATE_LIMITED",
    429,
  );
}

function timeoutError(status?: number) {
  return new NearbyPlacesError(
    "Nearby places took too long to load. Please try again shortly.",
    "TIMEOUT",
    status,
  );
}

async function requestPlaces(url: string, query: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: `data=${encodeURIComponent(query)}`,
    signal,
  });

  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    const now = Date.now();
    const until =
      retryAfter && /^\d+$/.test(retryAfter)
        ? now + Number(retryAfter) * 1000
        : Date.parse(retryAfter ?? "");
    // Cross-origin responses may not expose Retry-After to browsers.
    const retryAt = Number.isFinite(until) && until > now ? until : now + 30_000;
    rateLimitedUntil = Math.max(rateLimitedUntil, retryAt);
    throw rateLimitError();
  }
  if (response.status === 408 || response.status === 504) throw timeoutError(response.status);
  if (!response.ok) {
    throw new NearbyPlacesError(
      `Nearby places are unavailable (HTTP ${response.status}). Please try again later.`,
      "SERVER_ERROR",
      response.status,
    );
  }

  const body = await response.text();
  try {
    return JSON.parse(body);
  } catch {
    throw new NearbyPlacesError(
      "The places service returned unreadable data. Please try again later.",
      "INVALID_RESPONSE",
      response.status,
    );
  }
}

async function fetchNearbyPlacesFromOverpass(
  url: string,
  query: string,
  latitude: number,
  longitude: number,
): Promise<NearbyPlace[]> {
  if (Date.now() < rateLimitedUntil) throw rateLimitError();
  const controller = new AbortController();
  // Some clients do not interrupt a pending body read when aborted.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(timeoutError());
      controller.abort();
    }, OVERPASS_REQUEST_TIMEOUT_MS);
  });

  let data: unknown;
  try {
    data = await Promise.race([requestPlaces(url, query, controller.signal), deadline]);
  } catch (error) {
    if (error instanceof NearbyPlacesError) throw error;
    if (controller.signal.aborted) throw timeoutError();
    throw new NearbyPlacesError(
      "Could not reach the places service. Check your connection or try again later.",
      "NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timer);
  }

  if (data && typeof data === "object" && "remark" in data && typeof data.remark === "string") {
    if (/timed out|timeout/i.test(data.remark)) throw timeoutError();
  }
  try {
    return normalizeOverpassPlaces(data, latitude, longitude);
  } catch {
    throw new NearbyPlacesError(
      "The places service returned incomplete data. Please try again later.",
      "INVALID_RESPONSE",
    );
  }
}

/**
 * Retrieves real nearby places around a coordinate pair using OpenStreetMap Overpass API.
 *
 * Results are bounded (default 3,000 m, max 5,000 m), normalized into TripMate's
 * NearbyPlace contract, ordered by straight-line distance, and cached in memory.
 * Returns an empty array when a valid request finds no matching places.
 *
 * @throws {RangeError} When coordinates or radius fail validation.
 * @throws {NearbyPlacesError} On network, timeout, rate-limit, server, or malformed response errors.
 */
export async function getNearbyPlaces(
  latitude: number,
  longitude: number,
  radiusMeters: number = DEFAULT_SEARCH_RADIUS_METERS,
): Promise<NearbyPlace[]> {
  const params = validateSearchParams(latitude, longitude, radiusMeters);
  const cacheKey = buildDiscoveryCacheKey(
    params.latitude,
    params.longitude,
    params.radiusMeters,
  );

  try {
    return await getOrLoadCachedPlaces(cacheKey, async () => {
      const query = buildOverpassQuery(params.latitude, params.longitude, params.radiusMeters);
      const load = (url: string) => fetchNearbyPlacesFromOverpass(url, query, latitude, longitude);
      try {
        return await load(OVERPASS_API_URL);
      } catch (error) {
        // Both URLs serve VK Maps. Share one fallback and never bypass a quota.
        if (!isTemporary(error) || getStalePlaces(cacheKey)) throw error;
        return load(OVERPASS_FALLBACK_URL);
      }
    });
  } catch (error) {
    if (isTemporary(error) || (error instanceof NearbyPlacesError && error.code === "RATE_LIMITED")) {
      const previous = getStalePlaces(cacheKey);
      if (previous) return previous;
    }
    throw error;
  }
}

function isTemporary(error: unknown): boolean {
  if (!(error instanceof NearbyPlacesError)) return false;
  return (
    error.code === "NETWORK_ERROR" ||
    error.code === "TIMEOUT" ||
    (error.code === "SERVER_ERROR" && (error.status ?? 0) >= 500)
  );
}
