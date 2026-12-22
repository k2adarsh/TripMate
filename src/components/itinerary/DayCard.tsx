import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { TripsThemeColors } from "@/components/trips/TripCard";
import type { ItineraryDay } from "@/types/itinerary";
import type { NearbyPlace } from "@/types/nearbyPlace";
import { calculateDistanceMeters } from "@/utils/distance";

type Props = {
  day: ItineraryDay;
  dayNumber: number;
  colors: TripsThemeColors;
  busy: boolean;
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onReplace: (id: string, place: NearbyPlace) => void;
  onNotes: (notes: string) => void;
  onActivityNotes: (id: string, notes: string) => void;
  onRegenerate: () => void;
  alternatives: NearbyPlace[];
};

export function DayCard({
  day, dayNumber, colors, busy,
  onAdd, onRemove, onMove, onReplace,
  onNotes, onActivityNotes, onRegenerate, alternatives,
}: Props) {
  const [newActivity, setNewActivity] = useState("");
  const [replacing, setReplacing] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  function action(
    label: string,
    onPress: () => void,
    disabled = false,
    danger = false,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy || disabled}
        onPress={onPress}
        style={[
          styles.button,
          {
            borderColor: colors.border,
            backgroundColor: colors.surface,
            opacity: busy || disabled ? 0.4 : 1,
          },
        ]}
      >
        <Text style={{
          color: danger ? colors.error : colors.accent,
          fontWeight: "700",
          fontSize: 12,
        }}>
          {label}
        </Text>
      </Pressable>
    );
  }

  const inputStyle = [
    styles.input,
    {
      color: colors.ink,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
  ];

  return (
    <View style={[
      styles.card,
      {
        backgroundColor: colors.background,
        borderColor: colors.border,
      },
    ]}>
      <Pressable
        onPress={() => setExpanded(!expanded)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.heading, { color: colors.ink }]}>
              Day {dayNumber}
            </Text>
            <Text style={{ color: colors.muted }}>
              {day.date} | {day.activities.length} activities
            </Text>
          </View>
          <Text style={{ color: colors.accent }}>
            {expanded ? "Collapse" : "Expand"}
          </Text>
        </View>
      </Pressable>

      {expanded && (
        <>
          {day.activities.length === 0 && (
            <Text style={{ color: colors.muted }}>
              No activities planned. Add your own below.
            </Text>
          )}

          {day.activities.map((activity, index) => {
            const previous = day.activities[index - 1]?.place;
            const place = activity.place;

            const distance = previous && place
              ? calculateDistanceMeters(
                  previous.latitude,
                  previous.longitude,
                  place.latitude,
                  place.longitude,
                )
              : null;

            return (
              <View
                key={activity.id}
                style={[
                  styles.activity,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={{
                  color: colors.accent,
                  fontSize: 12,
                  fontWeight: "800",
                }}>
                  {activity.period.toUpperCase()}
                </Text>

                <Text style={{
                  color: colors.ink,
                  fontSize: 16,
                  fontWeight: "700",
                }}>
                  {index + 1}. {activity.name}
                </Text>

                <Text style={{ color: colors.muted }}>
                  {place?.category ?? "Custom activity"}
                  {activity.manual ? " | Customized" : ""}
                </Text>

                {place && (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {place.address ||
                      `${place.latitude.toFixed(4)}, ${place.longitude.toFixed(4)}`}
                  </Text>
                )}

                {distance !== null && (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {(distance / 1000).toFixed(2)} km from previous activity
                    {" (straight-line)"}
                  </Text>
                )}

                <View style={styles.row}>
                  {action("Move up", () => onMove(activity.id, -1), index === 0)}
                  {action("Move down", () => onMove(activity.id, 1),
                    index === day.activities.length - 1)}
                  {action("Replace", () =>
                    setReplacing(replacing === activity.id ? null : activity.id))}
                  {action("Remove", () => onRemove(activity.id), false, true)}
                </View>

                {replacing === activity.id && (
                  <View style={{ gap: 8 }}>
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>
                      Choose an alternative
                    </Text>

                    {alternatives.length === 0 && (
                      <Text style={{ color: colors.muted }}>
                        No unused nearby places available.
                      </Text>
                    )}

                    {alternatives.slice(0, 10).map((alternative) => (
                      <View key={alternative.id}>
                        {action(
                          `${alternative.name} - ${alternative.category}`,
                          () => {
                            onReplace(activity.id, alternative);
                            setReplacing(null);
                          },
                        )}
                      </View>
                    ))}

                    {action("Cancel", () => setReplacing(null))}
                  </View>
                )}

                <TextInput
                  value={activity.notes}
                  onChangeText={(notes) => onActivityNotes(activity.id, notes)}
                  placeholder="Activity notes..."
                  placeholderTextColor={colors.muted}
                  accessibilityLabel={`Notes for ${activity.name}`}
                  editable={!busy}
                  multiline
                  style={inputStyle}
                />
              </View>
            );
          })}

          <TextInput
            value={newActivity}
            onChangeText={setNewActivity}
            placeholder="Add your own activity..."
            placeholderTextColor={colors.muted}
            accessibilityLabel="New activity name"
            editable={!busy}
            style={inputStyle}
          />

          {action("Add activity", () => {
            if (newActivity.trim()) {
              onAdd(newActivity);
              setNewActivity("");
            }
          }, !newActivity.trim())}

          <TextInput
            value={day.notes}
            onChangeText={onNotes}
            placeholder="Notes for this day..."
            placeholderTextColor={colors.muted}
            accessibilityLabel={`Notes for day ${dayNumber}`}
            editable={!busy}
            multiline
            style={[...inputStyle, { minHeight: 65 }]}
          />

          {action("Regenerate this day", onRegenerate)}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  heading: {
    fontSize: 20,
    fontWeight: "800",
  },
  activity: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  button: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
  },
});
