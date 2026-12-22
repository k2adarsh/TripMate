import type { NearbyPlace, NearbyPlaceCategory } from "@/types/nearbyPlace";

export type TravelInterest =
  | "Nature"
  | "Sightseeing"
  | "Food"
  | "Adventure"
  | "History"
  | "Culture";

export type TravelPace = "Relaxed" | "Moderate" | "Packed";

export type TravelPreferences = {
  interests: TravelInterest[];
  pace: TravelPace;
  categories: NearbyPlaceCategory[];
  notes: string;
};

export type ActivityPeriod = "Morning" | "Afternoon" | "Evening";

export type ItineraryActivity = {
  id: string;
  name: string;
  place?: NearbyPlace;
  period: ActivityPeriod;
  notes: string;
  manual: boolean;
};

export type ItineraryDay = {
  date: string;
  activities: ItineraryActivity[];
  notes: string;
};

export type Itinerary = {
  tripId: string;
  preferences: TravelPreferences;
  days: ItineraryDay[];
  archivedDays: ItineraryDay[];
  warning?: string;
  pendingGeneration?: boolean;
};

export const DEFAULT_PREFERENCES: TravelPreferences = {
  interests: ["Sightseeing", "Nature"],
  pace: "Moderate",
  categories: [],
  notes: "",
};

export const ACTIVITIES_PER_DAY: Record<TravelPace, number> = {
  Relaxed: 3,
  Moderate: 4,
  Packed: 6,
};
