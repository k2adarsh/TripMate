import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { TripsThemeColors } from "@/components/trips/TripCard";
import type { NearbyPlaceCategory } from "@/types/nearbyPlace";
import type {
  TravelInterest,
  TravelPace,
  TravelPreferences,
} from "@/types/itinerary";

const interests: TravelInterest[] = [
  "Nature", "Sightseeing", "Food",
  "Adventure", "History", "Culture",
];

const categories: NearbyPlaceCategory[] = [
  "Attractions", "Restaurants", "Cafes", "Parks", "Museums",
];

const paces: TravelPace[] = ["Relaxed", "Moderate", "Packed"];

const paceLabels: Record<TravelPace, string> = {
  Relaxed: "2-3 activities/day",
  Moderate: "3-5 activities/day",
  Packed: "5-7 activities/day",
};

type Props = {
  value: TravelPreferences;
  onChange: (value: TravelPreferences) => void;
  colors: TripsThemeColors;
  disabled?: boolean;
};

function toggle<T>(items: T[], item: T): T[] {
  return items.includes(item)
    ? items.filter((value) => value !== item)
    : [...items, item];
}

export function TravelPreferencesForm({
  value, onChange, colors, disabled,
}: Props) {
  function chip(
    label: string,
    selected: boolean,
    onPress: () => void,
    description?: string,
  ) {
    return (
      <Pressable
        key={label}
        disabled={disabled}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        style={[
          styles.chip,
          {
            backgroundColor: selected ? colors.accent : colors.surface,
            borderColor: selected ? colors.accent : colors.border,
          },
        ]}
      >
        <Text style={{
          color: selected ? colors.background : colors.ink,
          fontWeight: "600",
        }}>
          {label}
        </Text>
        {description && (
          <Text style={{
            fontSize: 11,
            color: selected ? colors.background : colors.muted,
          }}>
            {description}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <View style={[
      styles.container,
      { backgroundColor: colors.background, borderColor: colors.border },
    ]}>
      <Text style={[styles.heading, { color: colors.ink }]}>
        Travel preferences
      </Text>

      <Text style={{ color: colors.muted }}>
        Personalize your automatic itinerary.
      </Text>

      <Text style={[styles.label, { color: colors.ink }]}>
        Interests
      </Text>

      <View style={styles.row}>
        {interests.map((interest) =>
          chip(interest, value.interests.includes(interest), () =>
            onChange({
              ...value,
              interests: toggle(value.interests, interest),
            }),
          ),
        )}
      </View>

      <Text style={[styles.label, { color: colors.ink }]}>
        Travel pace
      </Text>

      <View style={styles.row}>
        {paces.map((pace) =>
          chip(pace, value.pace === pace, () =>
            onChange({ ...value, pace }), paceLabels[pace],
          ),
        )}
      </View>

      <Text style={[styles.label, { color: colors.ink }]}>
        Preferred activity categories
      </Text>

      <View style={styles.row}>
        {categories.map((category) =>
          chip(category, value.categories.includes(category), () =>
            onChange({
              ...value,
              categories: toggle(value.categories, category),
            }),
          ),
        )}
      </View>

      <Text style={[styles.label, { color: colors.ink }]}>
        Personal preferences (optional)
      </Text>

      <TextInput
        value={value.notes}
        onChangeText={(notes) => onChange({ ...value, notes })}
        editable={!disabled}
        placeholder="Things to remember while planning..."
        placeholderTextColor={colors.muted}
        accessibilityLabel="Personal travel preferences"
        multiline
        style={[
          styles.input,
          {
            color: colors.ink,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  heading: {
    fontSize: 19,
    fontWeight: "800",
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 4,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 12,
    gap: 3,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 75,
    textAlignVertical: "top",
  },
});
