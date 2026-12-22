import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { TripDateSelector } from "@/components/trips/TripDateSelector";
import { BUDGET_CATEGORIES } from "@/features/budget/budgetConstants";
import {
  getDefaultExpenseFormData,
  hasExpenseFormErrors,
  validateExpenseForm,
} from "@/features/budget/budgetValidation";
import {
  formatMinorForInput,
  getCurrencyDecimals,
  getCurrencySymbol,
} from "@/features/budget/moneyUtils";
import { getLocalTodayISO } from "@/features/trips/tripUtils";
import type { Expense, ExpenseFormData, ExpenseFormErrors } from "@/types/expense";
import type { TripWithStatus } from "@/types/trip";
import { toTripsThemeColors, type BudgetColors } from "./budgetTheme";

type Props = {
  visible: boolean;
  trip: TripWithStatus;
  editingExpense: Expense | null;
  colors: BudgetColors;
  onSave: (formData: ExpenseFormData) => void;
  onCancel: () => void;
};

function buildInitialData(
  trip: TripWithStatus,
  editingExpense: Expense | null
): ExpenseFormData {
  if (editingExpense) {
    return {
      title: editingExpense.title,
      amount: formatMinorForInput(editingExpense.amountMinor, trip.currency),
      category: editingExpense.category,
      date: editingExpense.date,
      notes: editingExpense.notes ?? "",
    };
  }
  return getDefaultExpenseFormData(trip.startDate, trip.endDate);
}

export function ExpenseFormModal({
  visible,
  trip,
  editingExpense,
  colors,
  onSave,
  onCancel,
}: Props) {
  const [formData, setFormData] = useState<ExpenseFormData>(() =>
    buildInitialData(trip, editingExpense)
  );
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [touched, setTouched] = useState<
    Partial<Record<keyof ExpenseFormData, boolean>>
  >({});

  // Reset form state whenever the modal opens or target expense changes.
  const resetKey = `${visible}-${editingExpense?.id ?? "new"}-${trip.id}`;
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  if (resetKey !== lastResetKey) {
    setLastResetKey(resetKey);
    if (visible) {
      setFormData(buildInitialData(trip, editingExpense));
      setErrors({});
      setTouched({});
    }
  }

  const tripThemeColors = useMemo(() => toTripsThemeColors(colors), [colors]);
  const currencyDecimals = getCurrencyDecimals(trip.currency);

  const updateField = <K extends keyof ExpenseFormData>(
    key: K,
    value: ExpenseFormData[K]
  ) => {
    const next = { ...formData, [key]: value };
    setFormData(next);
    if (touched[key]) {
      const nextErrors = validateExpenseForm(next, trip.currency);
      setErrors((prev) => ({ ...prev, [key]: nextErrors[key] }));
    }
  };

  const handleBlur = (key: keyof ExpenseFormData) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    const nextErrors = validateExpenseForm(formData, trip.currency);
    setErrors((prev) => ({ ...prev, [key]: nextErrors[key] }));
  };

  const handleSubmit = () => {
    setTouched({
      title: true,
      amount: true,
      category: true,
      date: true,
      notes: true,
    });
    const validationErrors = validateExpenseForm(formData, trip.currency);
    setErrors(validationErrors);
    if (hasExpenseFormErrors(validationErrors)) return;
    onSave(formData);
  };

  const fieldError = (key: keyof ExpenseFormData) =>
    touched[key] ? errors[key] : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.backdrop}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close expense form"
          onPress={onCancel}
        />

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.ink }]}>
                {editingExpense ? "Edit Expense" : "Add Expense"}
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {trip.title} · Currency: {trip.currency}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close expense form"
              onPress={onCancel}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.pale, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "800" }}>
                ✕
              </Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.formBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Expense Title */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>
                EXPENSE TITLE *
              </Text>
              <TextInput
                accessibilityLabel="Expense title"
                value={formData.title}
                onChangeText={(val) => updateField("title", val)}
                onBlur={() => handleBlur("title")}
                placeholder="e.g., Hotel booking, Lunch, Cab ride"
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    color: colors.ink,
                    backgroundColor: colors.background,
                    borderColor: fieldError("title")
                      ? colors.danger
                      : colors.border,
                  },
                ]}
              />
              {fieldError("title") && (
                <Text style={[styles.error, { color: colors.danger }]}>
                  {fieldError("title")}
                </Text>
              )}
            </View>

            {/* Amount */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>
                AMOUNT ({trip.currency}) *
              </Text>
              <View
                style={[
                  styles.amountWrap,
                  {
                    backgroundColor: colors.background,
                    borderColor: fieldError("amount")
                      ? colors.danger
                      : colors.border,
                  },
                ]}
              >
                <Text style={[styles.currencyPrefix, { color: colors.ink }]}>
                  {getCurrencySymbol(trip.currency)}
                </Text>
                <TextInput
                  accessibilityLabel="Expense amount"
                  value={formData.amount}
                  onChangeText={(val) => updateField("amount", val)}
                  onBlur={() => handleBlur("amount")}
                  placeholder={currencyDecimals === 0 ? "5000" : "5000.00"}
                  placeholderTextColor={colors.muted}
                  keyboardType={
                    currencyDecimals === 0 ? "number-pad" : "decimal-pad"
                  }
                  style={[styles.amountInput, { color: colors.ink }]}
                />
              </View>
              {fieldError("amount") && (
                <Text style={[styles.error, { color: colors.danger }]}>
                  {fieldError("amount")}
                </Text>
              )}
            </View>

            {/* Category */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>
                CATEGORY *
              </Text>
              <View style={styles.categoryGrid}>
                {BUDGET_CATEGORIES.map((meta) => {
                  const selected = formData.category === meta.key;
                  return (
                    <Pressable
                      key={meta.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => updateField("category", meta.key)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: selected
                            ? colors.accent
                            : colors.background,
                          borderColor: selected ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          {
                            color: selected ? colors.background : colors.ink,
                          },
                        ]}
                      >
                        {meta.icon} {meta.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {fieldError("category") && (
                <Text style={[styles.error, { color: colors.danger }]}>
                  {fieldError("category")}
                </Text>
              )}
            </View>

            {/* Date */}
            <View style={styles.field}>
              <TripDateSelector
                label="EXPENSE DATE *"
                value={formData.date}
                onChange={(iso) => {
                  setTouched((prev) => ({ ...prev, date: true }));
                  updateField("date", iso);
                }}
                colors={tripThemeColors}
                placeholder="Select date"
              />
              <View style={styles.quickDateRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setTouched((prev) => ({ ...prev, date: true }));
                    updateField("date", getLocalTodayISO());
                  }}
                  style={[
                    styles.quickDateChip,
                    { backgroundColor: colors.pale, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.quickDateText, { color: colors.accent }]}>
                    Today
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setTouched((prev) => ({ ...prev, date: true }));
                    updateField("date", trip.startDate);
                  }}
                  style={[
                    styles.quickDateChip,
                    { backgroundColor: colors.pale, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.quickDateText, { color: colors.accent }]}>
                    Trip start ({trip.startDate})
                  </Text>
                </Pressable>
              </View>
              {fieldError("date") && (
                <Text style={[styles.error, { color: colors.danger }]}>
                  {fieldError("date")}
                </Text>
              )}
            </View>

            {/* Notes */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>
                NOTES (OPTIONAL)
              </Text>
              <TextInput
                accessibilityLabel="Expense notes"
                value={formData.notes}
                onChangeText={(val) => updateField("notes", val)}
                placeholder="Add receipt note, split details, or payment method..."
                placeholderTextColor={colors.muted}
                multiline
                style={[
                  styles.input,
                  styles.notesInput,
                  {
                    color: colors.ink,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.background }]}>
                {editingExpense ? "Update Expense" : "Save Expense"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 24, 20, 0.68)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  panel: {
    width: "100%",
    maxWidth: 500,
    maxHeight: "90%",
    borderWidth: 1,
    borderRadius: 22,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flexShrink: 1,
  },
  formBody: {
    padding: 18,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    minHeight: 46,
  },
  notesInput: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  amountWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  currencyPrefix: {
    fontSize: 17,
    fontWeight: "800",
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    paddingVertical: 12,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  catChip: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  quickDateRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quickDateChip: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickDateText: {
    fontSize: 11,
    fontWeight: "700",
  },
  error: {
    fontSize: 12,
    fontWeight: "600",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
