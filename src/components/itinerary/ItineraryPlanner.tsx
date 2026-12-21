import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { TripsThemeColors } from "@/components/trips/TripCard";
import type { Trip } from "@/types/trip";
import type { NearbyPlace } from "@/types/nearbyPlace";
import {
  DEFAULT_PREFERENCES,
  type Itinerary,
} from "@/types/itinerary";
import {
  generateItinerary,
  loadPlanningData,
} from "@/features/itinerary/generateItinerary";
import {
  getItinerary,
  saveItinerary,
} from "@/features/itinerary/itineraryStore";
import {
  addActivity,
  removeActivity,
  moveActivity,
  replaceActivity,
  updateDayNotes,
  updateActivityNotes,
  regenerateDay,
  reconcileTripDates,
  getUsedPlaceIds,
} from "@/features/itinerary/customizeItinerary";
import { DayCard } from "./DayCard";
import { TravelPreferencesForm } from "./TravelPreferences";

type Props = {
  trip: Trip;
  colors: TripsThemeColors;
};

export function ItineraryPlanner({ trip, colors }: Props) {
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPreferences, setShowPreferences] = useState(false);

  const current = useRef<Itinerary | null>(null);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  function persist(next: Itinerary) {
    current.current = next;
    setItinerary(next);

    writeQueue.current = writeQueue.current
      .catch(() => undefined)
      .then(() => saveItinerary(next))
      .catch(() => {
        setError("Could not save itinerary. Please try again.");
      });

    return writeQueue.current;
  }

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      current.current = null;
      setItinerary(null);
      setPlaces([]);
      setPreferences(DEFAULT_PREFERENCES);

      try {
        const saved = await getItinerary(trip.id);

        if (!active) return;

        if (saved) {
          let updated = reconcileTripDates(saved, trip);

          if (saved.pendingGeneration) {
            updated = await generateItinerary(trip, saved.preferences);

            if (!active) return;

            await saveItinerary(updated);
          }

          if (!active) return;
          current.current = updated;
          setItinerary(updated);
          setPreferences(updated.preferences);
        }
      } catch {
        if (active) setError("Could not load saved itinerary.");
      } finally {
        if (active) setLoading(false);
      }

      try {
        const data = await loadPlanningData(trip);
        if (active) setPlaces(data.places);
      } catch {
        if (active) setPlaces([]);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [trip.id, trip.startDate, trip.endDate,
      trip.destination.latitude, trip.destination.longitude]);

  function change(update: (value: Itinerary) => Itinerary) {
    if (!current.current || busy) return;
    void persist(update(current.current));
  }

  async function generate() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const next = await generateItinerary(trip, preferences);
      await persist(next);

      void loadPlanningData(trip)
        .then(data => {
          if (data.places.length > 0) setPlaces(data.places);
        })
        .catch(() => undefined);
      setShowPreferences(false);
    } catch {
      setError("Unable to generate itinerary. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function regenerate(date: string) {
    if (!current.current || busy) return;

    setBusy(true);
    setError("");

    try {
      const next = await regenerateDay(trip, current.current, date);
      await persist(next);

      void loadPlanningData(trip)
        .then(data => {
          if (data.places.length > 0) setPlaces(data.places);
        })
        .catch(() => undefined);
    } catch {
      setError("Could not regenerate this day. Existing plan preserved.");
    } finally {
      setBusy(false);
    }
  }

  function button(label: string, onPress: () => void) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        disabled={busy || loading}
        style={{
          padding: 14,
          borderRadius: 12,
          backgroundColor: colors.accent,
          alignItems: "center",
          opacity: busy || loading ? 0.5 : 1,
        }}
      >
        <Text style={{ color: colors.background, fontWeight: "700" }}>
          {label}
        </Text>
      </Pressable>
    );
  }

  const usedIds = itinerary
    ? getUsedPlaceIds(itinerary)
    : new Set<string>();

  const alternatives = places.filter(
    (place) => !usedIds.has(place.id) && place.category !== "Hotels",
  );

  return (
    <View style={{ gap: 14, marginTop: 16 }}>
      <Text style={{
        color: colors.ink,
        fontSize: 23,
        fontWeight: "800",
      }}>
        Smart Itinerary
      </Text>

      <Text style={{ color: colors.muted }}>
        Personalized daily plans based on nearby places,
        travel preferences and available weather forecasts.
      </Text>

      {(loading || busy) && (
        <View style={{ gap: 8, alignItems: "center" }}>
          <ActivityIndicator color={colors.accent} />
          <Text style={{ color: colors.muted }}>
            {loading ? "Loading itinerary..." : "Updating itinerary..."}
          </Text>
        </View>
      )}

      {!!error && (
        <Text style={{ color: colors.error }}>{error}</Text>
      )}

      {!loading && !itinerary && (
        <>
          <TravelPreferencesForm
            value={preferences}
            onChange={setPreferences}
            colors={colors}
            disabled={busy}
          />

          {button("Generate itinerary", () => void generate())}
        </>
      )}

      {itinerary && (
        <>
          <Text style={{ color: colors.muted }}>
            {itinerary.days.length} days | {itinerary.preferences.pace} pace
          </Text>

          {button(
            showPreferences ? "Hide preferences" : "Travel preferences",
            () => setShowPreferences(!showPreferences),
          )}

          {showPreferences && (
            <>
              <TravelPreferencesForm
                value={preferences}
                onChange={setPreferences}
                colors={colors}
                disabled={busy}
              />

              {button("Save preferences", () => {
                change((value) => ({ ...value, preferences }));
                setShowPreferences(false);
              })}
            </>
          )}

          {!!itinerary.warning && (
            <View style={{
              padding: 12,
              borderRadius: 10,
              backgroundColor: colors.pale,
            }}>
              <Text style={{ color: colors.ink }}>
                {itinerary.warning}
              </Text>
            </View>
          )}

          {itinerary.archivedDays.length > 0 && (
            <Text style={{ color: colors.muted }}>
              {itinerary.archivedDays.length} previous days preserved.
              Restore the original trip dates to access them.
            </Text>
          )}

          {itinerary.days.map((day, index) => (
            <DayCard
              key={day.date}
              day={day}
              dayNumber={index + 1}
              colors={colors}
              busy={busy}
              alternatives={alternatives}
              onAdd={(name) =>
                change((value) => addActivity(value, day.date, name))}
              onRemove={(id) =>
                change((value) => removeActivity(value, day.date, id))}
              onMove={(id, direction) =>
                change((value) => moveActivity(value, day.date, id, direction))}
              onReplace={(id, place) =>
                change((value) => replaceActivity(value, day.date, id, place))}
              onNotes={(notes) =>
                change((value) => updateDayNotes(value, day.date, notes))}
              onActivityNotes={(id, notes) =>
                change((value) => updateActivityNotes(value, day.date, id, notes))}
              onRegenerate={() => void regenerate(day.date)}
            />
          ))}
        </>
      )}
    </View>
  );
}
