import type { Trip } from "@/types/trip";
import type { NearbyPlace } from "@/types/nearbyPlace";
import { ACTIVITIES_PER_DAY, type Itinerary, type ItineraryDay } from "@/types/itinerary";
import {
  assignPeriods,
  getTripDates,
  loadPlanningData,
  planDay,
} from "./generateItinerary";

function updateDay(
  itinerary: Itinerary,
  date: string,
  update: (day: ItineraryDay) => ItineraryDay,
): Itinerary {
  return {
    ...itinerary,
    days: itinerary.days.map((day) =>
      day.date === date ? update(day) : day,
    ),
  };
}

export function addActivity(
  itinerary: Itinerary,
  date: string,
  name: string,
): Itinerary {
  if (!name.trim()) return itinerary;

  return updateDay(itinerary, date, (day) =>
    assignPeriods({
      ...day,
      activities: [
        ...day.activities,
        {
          id: `manual-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          name: name.trim(),
          period: "Evening",
          notes: "",
          manual: true,
        },
      ],
    }),
  );
}

export function removeActivity(
  itinerary: Itinerary,
  date: string,
  activityId: string,
): Itinerary {
  return updateDay(itinerary, date, (day) =>
    assignPeriods({
      ...day,
      activities: day.activities.filter(
        (activity) => activity.id !== activityId,
      ),
    }),
  );
}

export function moveActivity(
  itinerary: Itinerary,
  date: string,
  activityId: string,
  direction: -1 | 1,
): Itinerary {
  return updateDay(itinerary, date, (day) => {
    const activities = [...day.activities];
    const index = activities.findIndex((a) => a.id === activityId);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= activities.length) {
      return day;
    }

    [activities[index], activities[target]] = [
      activities[target], activities[index],
    ];

    return assignPeriods({ ...day, activities });
  });
}

export function updateDayNotes(
  itinerary: Itinerary,
  date: string,
  notes: string,
): Itinerary {
  return updateDay(itinerary, date, (day) => ({ ...day, notes }));
}

export function updateActivityNotes(
  itinerary: Itinerary,
  date: string,
  activityId: string,
  notes: string,
): Itinerary {
  return updateDay(itinerary, date, (day) => ({
    ...day,
    activities: day.activities.map((activity) =>
      activity.id === activityId
        ? { ...activity, notes }
        : activity,
    ),
  }));
}

export function getUsedPlaceIds(
  itinerary: Itinerary,
  excludedDate?: string,
): Set<string> {
  const ids = new Set<string>();

  for (const day of itinerary.days) {
    if (day.date === excludedDate) continue;

    for (const activity of day.activities) {
      if (activity.place) ids.add(activity.place.id);
    }
  }

  return ids;
}

export function replaceActivity(
  itinerary: Itinerary,
  date: string,
  activityId: string,
  place: NearbyPlace,
): Itinerary {
  if (getUsedPlaceIds(itinerary).has(place.id)) {
    return itinerary;
  }

  return updateDay(itinerary, date, (day) => ({
    ...day,
    activities: day.activities.map((activity) =>
      activity.id === activityId
        ? {
            ...activity,
            name: place.name,
            place,
            manual: true,
          }
        : activity,
    ),
  }));
}

export async function regenerateDay(
  trip: Trip,
  itinerary: Itinerary,
  date: string,
): Promise<Itinerary> {
  const current = itinerary.days.find((day) => day.date === date);

  if (!current) return itinerary;

  const { places, forecasts, warnings } = await loadPlanningData(trip);

  const usedIds = getUsedPlaceIds(itinerary, date);

  for (const activity of current.activities) {
    if (activity.place) usedIds.add(activity.place.id);
  }

  const replacement = planDay(
    trip,
    date,
    places,
    itinerary.preferences,
    usedIds,
    forecasts.find((forecast) => forecast.date === date),
  );

  if (replacement.activities.length === 0) {
    return {
      ...itinerary,
      warning: [
        ...warnings,
        "No unused alternatives available. Existing activities preserved.",
      ].join(" "),
    };
  }

  const manualActivities = current.activities.filter(
    (activity) => activity.manual || activity.notes.trim(),
  );

  const limit = Math.max(
    0,
    ACTIVITIES_PER_DAY[itinerary.preferences.pace] -
      manualActivities.length,
  );

  const replacements = replacement.activities.slice(0, limit);

  const retained = current.activities
    .filter(activity => !activity.manual && !activity.notes.trim())
    .slice(0, Math.max(0, limit - replacements.length));

  const updated = updateDay(itinerary, date, () =>
    assignPeriods({
      ...replacement,
      notes: current.notes,
      activities: [
        ...manualActivities,
        ...replacements,
        ...retained,
      ],
    }),
  );

  return {
    ...updated,
    warning: warnings.join(" ") || undefined,
  };
}

export function reconcileTripDates(
  itinerary: Itinerary,
  trip: Trip,
): Itinerary {
  const dates = getTripDates(trip.startDate, trip.endDate);
  const existing = [...itinerary.days, ...itinerary.archivedDays];

  const days = dates.map((date) =>
    existing.find((day) => day.date === date) ?? {
      date,
      activities: [],
      notes: "",
    },
  );

  const archivedDays = existing.filter(
    (day) => !dates.includes(day.date),
  );

  return {
    ...itinerary,
    days,
    archivedDays,
  };
}
