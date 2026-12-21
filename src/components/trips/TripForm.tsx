import { TravelPreferencesForm } from "@/components/itinerary/TravelPreferences";
import { DEFAULT_PREFERENCES, type TravelPreferences } from "@/types/itinerary";

import { useState, useRef } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, Animated, Easing } from "react-native";
import type { ScrollViewInstance } from "react-native";
import { Pressable } from "react-native-gesture-handler";
import { TripDestinationField } from "./TripDestinationField";
import { TripDateSelector } from "./TripDateSelector";
import type { TripFormData, TripFormErrors } from "@/types/trip";
import { validateTripForm, getDefaultFormData } from "@/features/trips/tripValidation";
import {
  computeDuration,
  computeTripStatus,
  formatISODate,
  getInclusiveDayCount,
  getLocalTodayISO,
  parseISODate,
  validateDateRange,
} from "@/features/trips/tripUtils";
import type { TripsThemeColors } from "@/components/trips/TripCard";

type Props = {
  initialData?: TripFormData;
  colors: TripsThemeColors;
  onSubmit: (data: TripFormData, preferences: TravelPreferences) => Promise<void>;
  onCancel: () => void;
  submitting?: boolean;
  title: string;
};

export function TripForm({
  initialData,
  colors,
  onSubmit,
  onCancel,
  submitting,
  title,
}: Props) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [formData, setFormData] = useState<TripFormData>(
    initialData || getDefaultFormData()
  );
  const [errors, setErrors] = useState<TripFormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof TripFormData, boolean>>>({});
  const [focusedField, setFocusedField] = useState<keyof TripFormData | null>(null);
  const isSubmittingRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const [fieldAnimations] = useState(() => {
    const anims: Record<keyof TripFormData, Animated.Value> = {
      title: new Animated.Value(0),
      destination: new Animated.Value(0),
      startDate: new Animated.Value(0),
      endDate: new Animated.Value(0),
      budget: new Animated.Value(0),
      currency: new Animated.Value(0),
      travellers: new Animated.Value(0),
      notes: new Animated.Value(0),
    };
    return anims;
  });

  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const currencies = ["INR", "USD", "EUR", "GBP"];
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [baseline, setBaseline] = useState<TripFormData>(initialData || getDefaultFormData());
  const [prevInitial, setPrevInitial] = useState(initialData);
  if (initialData !== prevInitial) {
    setPrevInitial(initialData);
    const nextBase = initialData || getDefaultFormData();
    setBaseline(nextBase);
    setFormData(nextBase);
    setErrors({});
    setTouched({});
    setConfirmDiscard(false);
  }

  const isDirty =
    formData.title !== baseline.title ||
    formData.destination?.id !== baseline.destination?.id ||
    formData.startDate !== baseline.startDate ||
    formData.endDate !== baseline.endDate ||
    formData.budget !== baseline.budget ||
    formData.currency !== baseline.currency ||
    formData.travellers !== baseline.travellers ||
    formData.notes !== baseline.notes ||
    (!title.includes("Edit") &&
      JSON.stringify(preferences) !== JSON.stringify(DEFAULT_PREFERENCES));

  const requestCancel = () => {
    if (submitting) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onCancel();
  };

  const validateField = (name: keyof TripFormData, value: any) => {
    const testData = { ...formData, [name]: value };
    const fieldErrors = validateTripForm(testData);
    setErrors((prev) => ({ ...prev, [name]: fieldErrors[name] }));
  };

  const handleChange = (name: keyof TripFormData, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (touched[name]) validateField(name, value);
  };

  const handleBlur = (name: keyof TripFormData) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    validateField(name, formData[name]);
  };

  const handleFocus = (name: keyof TripFormData) => {
    setFocusedField(name);
    Animated.timing(fieldAnimations[name], {
      toValue: 1,
      duration: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  };

  const handleBlurAnim = (name: keyof TripFormData) => {
    setFocusedField((prev) => (prev === name ? null : prev));
    Animated.timing(fieldAnimations[name], {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: false,
    }).start();
  };

  const handleSubmit = async () => {
    if (submitting || isSubmittingRef.current) return;
    const allTouched = Object.keys(formData).reduce(
      (acc, k) => ({ ...acc, [k]: true }),
      {} as Partial<Record<keyof TripFormData, boolean>>
    );
    setTouched(allTouched);
    const validationErrors = validateTripForm(formData);
    setErrors(validationErrors);
    if (!hasErrors(validationErrors)) {
      isSubmittingRef.current = true;
      try {
        await onSubmit(formData, preferences);
      } finally {
        isSubmittingRef.current = false;
      }
    } else if (scrollRef.current) {
      scrollRef.current.scrollTo({ y: 0, animated: true });
    }
  };

  const applyDatePreset = (days: number) => {
    const baseIso = formData.startDate || getLocalTodayISO();
    const start = parseISODate(baseIso);
    const end = new Date(start.getTime() + (days - 1) * 86400000);
    const endIso = formatISODate(end);
    setFormData((prev) => {
      const next = { ...prev, startDate: baseIso, endDate: endIso };
      if (touched.startDate || touched.endDate) {
        const fieldErrors = validateTripForm(next);
        setErrors((e) => ({
          ...e,
          startDate: fieldErrors.startDate,
          endDate: fieldErrors.endDate,
        }));
      }
      return next;
    });
  };

  const currencySymbol = (cur: string) => {
    const map: Record<string, string> = {
      INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥", CAD: "C$", AUD: "A$",
    };
    return map[cur] || cur;
  };

  const fieldError = (name: keyof TripFormData) => touched[name] && errors[name];
  const fieldFocused = (name: keyof TripFormData) => fieldAnimations[name];

  // Build input wrapper style with magnetic focus ring and error highlight
  const getInputWrapStyle = (name: keyof TripFormData) => {
    const error = Boolean(fieldError(name));
    const isFocused = focusedField === name;
    const focusedAnim = fieldFocused(name);
    return {
      backgroundColor: colors.surfaceElevated,
      borderColor: error ? colors.error : isFocused ? colors.unexpected : colors.border,
      borderWidth: 1,
      borderTopWidth: 1,
      borderTopColor: error
        ? colors.error
        : isFocused
        ? colors.unexpected
        : colors.borderHighlight || colors.border,
      shadowColor: error ? colors.error : isFocused ? colors.unexpected : "transparent",
      shadowOpacity: error ? 0.18 : focusedAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.15] }),
      shadowRadius: error ? 10 : focusedAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }),
      elevation: error || isFocused ? 3 : 0,
    };
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.formTitle, { color: colors.ink }]}>{title}</Text>

        {/* Trip Name */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>Trip Name</Text>
          <Animated.View
            style={[
              styles.inputWrap,
              getInputWrapStyle("title"),
            ]}
          >
            <TextInput
              accessibilityLabel="Trip Name"
              style={[styles.input, { color: colors.ink }]}
              value={formData.title}
              onChangeText={(v: string) => handleChange("title", v)}
              onBlur={() => {
                handleBlur("title");
                handleBlurAnim("title");
              }}
              onFocus={() => handleFocus("title")}
              placeholder="e.g., Winter Vacation"
              placeholderTextColor={colors.muted}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="next"
              selectionColor={colors.unexpected}
              editable={!submitting}
            />
          </Animated.View>
          {Boolean(fieldError("title")) && (
            <Animated.Text style={[styles.errorText, { color: colors.error }]}>{errors.title}</Animated.Text>
          )}
        </View>

        {/* Destination */}
        <View style={[styles.field, { zIndex: 50 }]}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>Destination</Text>
          <TripDestinationField
            value={formData.destination}
            onChange={(dest) => {
              setTouched((prev) => ({ ...prev, destination: true }));
              handleChange("destination", dest);
              validateField("destination", dest);
            }}
            colors={colors}
            disabled={submitting}
          />
          {Boolean(fieldError("destination")) && (
            <Animated.Text style={[styles.errorText, { color: colors.error }]}>{errors.destination}</Animated.Text>
          )}
        </View>

        {/* Dates */}
        <View style={styles.presetRow}>
          {[
            { label: "1 Day", days: 1 },
            { label: "3 Days", days: 3 },
            { label: "1 Week", days: 7 },
          ].map((preset) => (
            <Pressable
              key={preset.label}
              onPress={() => applyDatePreset(preset.days)}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={`Set ${preset.label} trip duration`}
              style={({ pressed }) => [
                styles.presetChip,
                {
                  backgroundColor: colors.pale,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[styles.presetChipText, { color: colors.accent }]}>
                {preset.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.dateRow}>
          <View style={[styles.field, { flex: 1 }]}>
            <TripDateSelector
              label="START DATE"
              value={formData.startDate}
              onChange={(v: string) => {
                setFormData((prev) => {
                  const next = {
                    ...prev,
                    startDate: v,
                    endDate: prev.endDate && v > prev.endDate ? v : prev.endDate,
                  };
                  if (touched.startDate || touched.endDate) {
                    const fieldErrors = validateTripForm(next);
                    setErrors((e) => ({
                      ...e,
                      startDate: fieldErrors.startDate,
                      endDate: fieldErrors.endDate,
                    }));
                  }
                  return next;
                });
              }}
              colors={colors}
              minDate={undefined}
              maxDate={undefined}
              disabled={submitting}
              placeholder="Start date"
            />
            {Boolean(fieldError("startDate")) && (
              <Animated.Text style={[styles.errorText, { color: colors.error }]}>{errors.startDate}</Animated.Text>
            )}
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <TripDateSelector
              label="END DATE"
              value={formData.endDate}
              onChange={(v: string) => handleChange("endDate", v)}
              colors={colors}
              minDate={formData.startDate || undefined}
              maxDate={undefined}
              disabled={submitting}
              placeholder="End date"
            />
            {Boolean(fieldError("endDate")) && (
              <Animated.Text style={[styles.errorText, { color: colors.error }]}>{errors.endDate}</Animated.Text>
            )}
          </View>
        </View>
        {Boolean(
          formData.startDate &&
            formData.endDate &&
            validateDateRange(formData.startDate, formData.endDate)
        ) && (
          <View
            style={[
              styles.durationPill,
              {
                backgroundColor: colors.paleUnexpected || colors.pale,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.durationText, { color: colors.unexpected }]}>
              {(() => {
                const days = getInclusiveDayCount(formData.startDate, formData.endDate);
                const nights = Math.max(0, days - 1);
                const status = computeTripStatus(formData.startDate, formData.endDate);
                const nightText = nights === 1 ? "1 night" : `${nights} nights`;
                return `✦ ${computeDuration(formData.startDate, formData.endDate)} · ${nightText} · ${status}`;
              })()}
            </Text>
          </View>
        )}

        {/* Budget */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>Budget</Text>
          <Animated.View
            style={[
              styles.inputWrap,
              getInputWrapStyle("budget"),
            ]}
          >
            <Text style={[styles.currencyPrefix, { color: colors.ink }]}>
              {currencySymbol(formData.currency)}
            </Text>
            <TextInput
              accessibilityLabel="Budget"
              style={[styles.input, { flex: 1, paddingLeft: 8, color: colors.ink }]}
              value={formData.budget}
              onChangeText={(v: string) => handleChange("budget", v)}
              onBlur={() => {
                handleBlur("budget");
                handleBlurAnim("budget");
              }}
              onFocus={() => handleFocus("budget")}
              placeholder="15000"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              autoComplete="off"
              returnKeyType="next"
              selectionColor={colors.unexpected}
              editable={!submitting}
            />
          </Animated.View>
          {Boolean(fieldError("budget")) && (
            <Animated.Text style={[styles.errorText, { color: colors.error }]}>{errors.budget}</Animated.Text>
          )}
        </View>

        {/* Currency */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>Currency</Text>
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                borderWidth: 1,
                borderTopWidth: 1,
                borderTopColor: colors.borderHighlight || colors.border,
                shadowColor: "#000",
                shadowOpacity: 0.06,
                shadowRadius: 4,
                shadowOffset: { width: 0, height: 2 },
                elevation: 1,
              },
            ]}
          >
            <Pressable
              onPress={() => setShowCurrencyPicker((v) => !v)}
              style={({ pressed }) => [
                styles.selectButton,
                { backgroundColor: pressed ? colors.paleUnexpected : "transparent" },
              ]}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Select currency"
            >
              <Text style={[styles.selectButtonText, { color: colors.ink }]}>
                {formData.currency} ({currencySymbol(formData.currency)})
              </Text>
              <Text style={[styles.chevron, { color: colors.muted }]}>
                {showCurrencyPicker ? "▲" : "▼"}
              </Text>
            </Pressable>
          </View>
          {showCurrencyPicker && (
            <View style={styles.currencyRow}>
              {currencies.map((cur) => {
                const active = formData.currency === cur;
                return (
                  <Pressable
                    key={cur}
                    onPress={() => {
                      handleChange("currency", cur);
                      setShowCurrencyPicker(false);
                    }}
                    style={[
                      styles.currencyChip,
                      {
                        backgroundColor: active ? colors.unexpected : colors.surfaceElevated,
                        borderColor: active ? colors.unexpected : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: active ? colors.background : colors.ink,
                      }}
                    >
                      {cur}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Travellers */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>Travellers</Text>
          <Animated.View
            style={[
              styles.inputWrap,
              getInputWrapStyle("travellers"),
            ]}
          >
            <Pressable
              onPress={() => {
                const current = Number(formData.travellers) || 1;
                if (current > 1) {
                  setTouched((p) => ({ ...p, travellers: true }));
                  handleChange("travellers", String(current - 1));
                }
              }}
              disabled={submitting || (Number(formData.travellers) || 1) <= 1}
              accessibilityRole="button"
              accessibilityLabel="Decrease travellers"
              style={({ pressed }) => [
                styles.stepperBtn,
                {
                  borderRightColor: colors.border,
                  opacity:
                    submitting || (Number(formData.travellers) || 1) <= 1
                      ? 0.35
                      : pressed
                      ? 0.7
                      : 1,
                },
              ]}
            >
              <Text style={[styles.stepperText, { color: colors.ink }]}>−</Text>
            </Pressable>
            <TextInput
              accessibilityLabel="Travellers"
              style={[styles.input, { color: colors.ink, textAlign: "center" }]}
              value={formData.travellers}
              onChangeText={(v: string) => handleChange("travellers", v.replace(/\D/g, ""))}
              onBlur={() => {
                handleBlur("travellers");
                handleBlurAnim("travellers");
              }}
              onFocus={() => handleFocus("travellers")}
              placeholder="1"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              autoComplete="off"
              returnKeyType="next"
              selectionColor={colors.unexpected}
              editable={!submitting}
            />
            <Pressable
              onPress={() => {
                const current = Number(formData.travellers) || 0;
                setTouched((p) => ({ ...p, travellers: true }));
                handleChange("travellers", String(current + 1));
              }}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Increase travellers"
              style={({ pressed }) => [
                styles.stepperBtn,
                {
                  borderLeftColor: colors.border,
                  borderRightWidth: 0,
                  borderLeftWidth: 1,
                  opacity: submitting ? 0.35 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.stepperText, { color: colors.ink }]}>+</Text>
            </Pressable>
          </Animated.View>
          {Boolean(fieldError("travellers")) && (
            <Animated.Text style={[styles.errorText, { color: colors.error }]}>{errors.travellers}</Animated.Text>
          )}
        </View>

        {!title.includes("Edit") && (
          <TravelPreferencesForm
            value={preferences}
            onChange={setPreferences}
            colors={colors}
            disabled={submitting}
          />
        )}

        {/* Notes */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>Notes (optional)</Text>
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                borderWidth: 1,
                borderTopWidth: 1,
                borderTopColor: colors.borderHighlight || colors.border,
                shadowColor: "#000",
                shadowOpacity: 0.06,
                shadowRadius: 4,
                shadowOffset: { width: 0, height: 2 },
                elevation: 1,
              },
            ]}
          >
            <TextInput
              accessibilityLabel="Notes"
              style={[styles.input, { minHeight: 90, textAlignVertical: "top", color: colors.ink }]}
              value={formData.notes}
              onChangeText={(v: string) => handleChange("notes", v)}
              placeholder="Add any notes..."
              placeholderTextColor={colors.muted}
              autoCapitalize="sentences"
              multiline
              returnKeyType="done"
              selectionColor={colors.unexpected}
              editable={!submitting}
            />
          </View>
        </View>

        {confirmDiscard && (
          <View
            style={[
              styles.discardBanner,
              { backgroundColor: colors.paleCoral, borderColor: colors.warning },
            ]}
          >
            <Text style={[styles.discardText, { color: colors.ink }]}>
              Discard unsaved changes?
            </Text>
            <View style={styles.discardActions}>
              <Pressable
                onPress={() => setConfirmDiscard(false)}
                style={[styles.discardBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.ink }}>
                  Keep Editing
                </Text>
              </Pressable>
              <Pressable
                onPress={onCancel}
                style={[styles.discardBtn, { borderColor: colors.error, backgroundColor: colors.error }]}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.background }}>
                  Discard
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <Pressable
            onPress={requestCancel}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            disabled={submitting}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.unexpected, opacity: pressed ? 0.85 : 1 },
            ]}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityState={{ busy: submitting }}
          >
            <Text
              style={[
                styles.primaryBtnText,
                { color: colors.background },
              ]}
            >
              {submitting ? "Saving…" : title.includes("Edit") ? "Update Trip" : "Create Trip"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function hasErrors(errors: TripFormErrors): boolean {
  return Object.values(errors).some((v) => v !== undefined);
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 24, gap: 18, paddingBottom: 40 },
  formTitle: { fontSize: 24, fontWeight: "800", marginBottom: 4 },
  field: { gap: 6 },
  dateRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  presetRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: -6 },
  presetChip: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  presetChipText: { fontSize: 11, fontWeight: "700" },
  durationPill: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: -6,
  },
  durationText: { fontSize: 12, fontWeight: "700" },
  fieldLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    overflow: "hidden",
    // Base liquid glass shadow
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  input: { flex: 1, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15 },
  stepperBtn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: 1,
  },
  stepperText: { fontSize: 20, fontWeight: "700" },
  discardBanner: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  discardText: { fontSize: 13, fontWeight: "700" },
  discardActions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  discardBtn: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  currencyPrefix: { paddingLeft: 16, fontSize: 18, fontWeight: "700" },
  selectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  selectButtonText: { fontSize: 15, fontWeight: "600" },
  chevron: { fontSize: 12 },
  currencyRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  currencyChip: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  errorText: { fontSize: 12, marginTop: 2 },
  actions: { flexDirection: "row", gap: 12, marginTop: 8 },
  primaryBtn: {
    flex: 1,
    borderRadius: 100,
    paddingVertical: 14,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "800" },
  secondaryBtn: {
    flex: 1,
    borderRadius: 100,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  secondaryBtnText: { fontSize: 14, fontWeight: "700" },
});
