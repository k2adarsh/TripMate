import { getNearbyPlaces } from "@/services/nearbyPlacesService";
import { getWeather } from "@/services/weatherService";
import { calculateDistanceMeters } from "@/utils/distance";
import type { NearbyPlace, NearbyPlaceCategory } from "@/types/nearbyPlace";
import type { Trip } from "@/types/trip";
import type { DailyForecast } from "@/types/weather";
import {
  ACTIVITIES_PER_DAY,
  type ActivityPeriod,
  type Itinerary,
  type ItineraryDay,
  type TravelInterest,
  type TravelPreferences,
} from "@/types/itinerary";

const interestCategories: Record<TravelInterest, NearbyPlaceCategory[]> = {
  Nature: ["Parks"],
  Sightseeing: ["Attractions", "Museums"],
  Food: ["Restaurants", "Cafes"],
  Adventure: ["Parks", "Attractions"],
  History: ["Museums", "Attractions"],
  Culture: ["Museums", "Attractions"],
};

export function getTripDates(start: string, end: string): string[] {
  const first = new Date(start + "T00:00:00Z");
  const last = new Date(end + "T00:00:00Z");

  if (!Number.isFinite(first.getTime()) ||
      !Number.isFinite(last.getTime()) || first > last) {
    return [];
  }

  const dates: string[] = [];

  for (
    const day = new Date(first);
    day <= last;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    dates.push(day.toISOString().slice(0, 10));
  }

  return dates;
}

function isRainy(forecast?: DailyForecast): boolean {
  if (!forecast) return false;

  return (forecast.precipitationProbability ?? 0) >= 60 ||
    (forecast.code >= 51 && forecast.code <= 67) ||
    (forecast.code >= 80 && forecast.code <= 82) ||
    forecast.code >= 95;
}

function preferenceScore(
  place: NearbyPlace,
  preferences: TravelPreferences,
  forecast?: DailyForecast,
): number {
  let score = 0;

  for (const interest of preferences.interests) {
    if (interestCategories[interest].includes(place.category)) {
      score += 3;
    }
  }

  if (preferences.categories.includes(place.category)) {
    score += 5;
  }

  if (isRainy(forecast)) {
    if (["Museums", "Restaurants", "Cafes"].includes(place.category)) {
      score += 10;
    } else if (place.category === "Parks") {
      score -= 10;
    }
  }

  return score;
}

export function assignPeriods(day: ItineraryDay): ItineraryDay {
  const periods: ActivityPeriod[] = [
    "Morning", "Afternoon", "Evening",
  ];

  return {
    ...day,
    activities: day.activities.map((activity, index) => ({
      ...activity,
      period: periods[
        Math.min(2, Math.floor(index * 3 / day.activities.length))
      ],
    })),
  };
}

export function planDay(
  trip: Trip,
  date: string,
  places: NearbyPlace[],
  preferences: TravelPreferences,
  usedIds: Set<string>,
  forecast?: DailyForecast,
  limit = ACTIVITIES_PER_DAY[preferences.pace],
): ItineraryDay {
  const candidates = places.filter(
    (place) => !usedIds.has(place.id) && place.category !== "Hotels",
  );

  const day: ItineraryDay = {
    date,
    activities: [],
    notes: "",
  };

  let latitude = trip.destination.latitude;
  let longitude = trip.destination.longitude;

  while (day.activities.length < limit && candidates.length > 0) {
    const score = (place: NearbyPlace) =>
      preferenceScore(place, preferences, forecast) -
      calculateDistanceMeters(
        latitude,
        longitude,
        place.latitude,
        place.longitude,
      ) / 500;

    candidates.sort((a, b) => score(b) - score(a));

    const place = candidates.shift()!;

    if (usedIds.has(place.id)) continue;

    usedIds.add(place.id);

    day.activities.push({
      id: `${date}-${place.id}`,
      name: place.name,
      place,
      period: "Morning",
      notes: "",
      manual: false,
    });

    latitude = place.latitude;
    longitude = place.longitude;
  }

  return assignPeriods(day);
}

export async function loadPlanningData(trip: Trip) {
  const { latitude, longitude } = trip.destination;

  const [placesResult, weatherResult] = await Promise.allSettled([
    getNearbyPlaces(latitude, longitude, 1500),
    getWeather(latitude, longitude),
  ]);

  const places = placesResult.status === "fulfilled"
    ? placesResult.value
    : [];

  const forecasts = weatherResult.status === "fulfilled"
    ? weatherResult.value.daily
    : [];

  const warnings: string[] = [];

  if (placesResult.status === "rejected") {
    warnings.push("Nearby places unavailable. You can plan manually.");
  } else if (places.length === 0) {
    warnings.push("No nearby places found. Add activities manually.");
  }

  if (weatherResult.status === "rejected") {
    warnings.push("Weather forecast unavailable.");
  }

  return { places, forecasts, warnings };
}

export async function generateItinerary(
  trip: Trip,
  preferences: TravelPreferences,
): Promise<Itinerary> {
  const dates = getTripDates(trip.startDate, trip.endDate);
  const { places, forecasts, warnings } = await loadPlanningData(trip);
  const usedIds = new Set<string>();

  const availableCount = new Set(
    places.filter((p) => p.category !== "Hotels").map((p) => p.id),
  ).size;

  const days = dates.map((date, index) => {
    const remaining = Math.max(0, availableCount - usedIds.size);
    const limit = Math.min(
      ACTIVITIES_PER_DAY[preferences.pace],
      Math.ceil(remaining / (dates.length - index)),
    );

    return planDay(
      trip,
      date,
      places,
      preferences,
      usedIds,
      forecasts.find((forecast) => forecast.date === date),
      limit,
    );
  });

  if (days.some((day) => day.activities.length <
      ACTIVITIES_PER_DAY[preferences.pace])) {
    warnings.push("Limited nearby attractions. Add more activities manually.");
  }

  if (dates.some((date) => !forecasts.some((f) => f.date === date))) {
    warnings.push("Forecasts are not available for all trip dates.");
  }

  return {
    tripId: trip.id,
    preferences,
    days,
    archivedDays: [],
    warning: warnings.join(" ") || undefined,
  };
}
