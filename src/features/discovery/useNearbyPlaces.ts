import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_SEARCH_RADIUS_METERS } from "@/features/discovery/overpassQuery";
import { registerDiscoveredPlaces } from "@/features/places/placeRegistry";
import {
  getNearbyPlaces,
  NearbyPlacesError,
  type NearbyPlacesErrorCode,
} from "@/services/nearbyPlacesService";
import type { Destination } from "@/types/destination";
import type { NearbyPlace } from "@/types/nearbyPlace";

// Mounted screens retry together. The service shares the in-flight request.
const retryListeners = new Set<(key: string) => void>();

type FetchState = {
  requestKey: string;
  places: NearbyPlace[];
  error: string | null;
  errorCode: NearbyPlacesErrorCode | null;
};

export type UseNearbyPlacesResult = {
  places: NearbyPlace[];
  loading: boolean;
  error: string | null;
  errorCode: NearbyPlacesErrorCode | null;
  retry: () => void;
};

function toUserErrorMessage(reason: unknown): {
  message: string;
  code: NearbyPlacesErrorCode | null;
} {
  if (reason instanceof NearbyPlacesError) {
    return { message: reason.message, code: reason.code };
  }
  if (reason instanceof RangeError) {
    return { message: "Invalid destination coordinates or search radius.", code: null };
  }
  return {
    message: "Unable to load nearby places right now. Please try again.",
    code: null,
  };
}

/**
 * Loads normalized OpenStreetMap nearby places for a selected destination,
 * registering retrieved items for Place Details and guarding against stale
 * responses when switching destinations rapidly.
 */
export function useNearbyPlaces(
  destination: Destination | null,
  radiusMeters?: number,
): UseNearbyPlacesResult {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FetchState | null>(null);
  const requestSeq = useRef(0);

  const searchKey = destination
    ? `${destination.id}:${destination.latitude}:${destination.longitude}:${radiusMeters ?? DEFAULT_SEARCH_RADIUS_METERS}`
    : null;
  const requestKey = `${searchKey}:${attempt}`;

  useEffect(() => {
    if (!searchKey) return;
    const onRetry = (key: string) => {
      if (key === searchKey) setAttempt((count) => count + 1);
    };
    retryListeners.add(onRetry);
    return () => {
      retryListeners.delete(onRetry);
    };
  }, [searchKey]);

  const retry = useCallback(() => {
    if (searchKey) retryListeners.forEach((notify) => notify(searchKey));
  }, [searchKey]);

  useEffect(() => {
    if (!destination) {
      requestSeq.current += 1;
      return;
    }

    const seq = ++requestSeq.current;
    const activeDestination = destination;
    const activeKey = requestKey;

    getNearbyPlaces(activeDestination.latitude, activeDestination.longitude, radiusMeters).then(
      (places) => {
        if (seq !== requestSeq.current) return;
        registerDiscoveredPlaces(places, activeDestination);
        setState({
          requestKey: activeKey,
          places,
          error: null,
          errorCode: null,
        });
      },
      (reason: unknown) => {
        if (seq !== requestSeq.current) return;
        const parsed = toUserErrorMessage(reason);
        setState({
          requestKey: activeKey,
          places: [],
          error: parsed.message,
          errorCode: parsed.code,
        });
      },
    );

    return () => {
      requestSeq.current += 1;
    };
  }, [destination, radiusMeters, requestKey]);

  if (!destination) {
    return {
      places: [],
      loading: false,
      error: null,
      errorCode: null,
      retry,
    };
  }

  const current = state?.requestKey === requestKey ? state : null;

  return {
    places: current?.places ?? [],
    loading: current === null,
    error: current?.error ?? null,
    errorCode: current?.errorCode ?? null,
    retry,
  };
}
