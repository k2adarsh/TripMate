import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  BUDGET_CATEGORIES,
  DEFAULT_ALLOCATIONS,
} from "@/features/budget/budgetConstants";
import { allocateBudgetMinor } from "@/features/budget/budgetCalculations";
import { validateAllocationDrafts } from "@/features/budget/budgetValidation";
import { formatMoney } from "@/features/budget/moneyUtils";
import type { AllocationPercentages, BudgetCategory } from "@/types/budget";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  totalBudgetMinor: number;
  currency: string;
  allocations: AllocationPercentages;
  isCustom: boolean;
  onSave: (next: AllocationPercentages) => void;
  onReset: () => void;
  colors: BudgetColors;
};

function toDraftStrings(
  allocations: AllocationPercentages
): Record<BudgetCategory, string> {
  return {
    accommodation: String(allocations.accommodation),
    food: String(allocations.food),
    transportation: String(allocations.transportation),
    activities: String(allocations.activities),
    shopping: String(allocations.shopping),
    emergency: String(allocations.emergency),
  };
}

export function AllocationEditor({
  totalBudgetMinor,
  currency,
  allocations,
  isCustom,
  onSave,
  onReset,
  colors,
}: Props) {
  const [drafts, setDrafts] = useState<Record<BudgetCategory, string>>(() =>
    toDraftStrings(allocations)
  );
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const [prevSource, setPrevSource] = useState(allocations);
  if (allocations !== prevSource) {
    setPrevSource(allocations);
    setDrafts(toDraftStrings(allocations));
  }

  const validation = useMemo(() => validateAllocationDrafts(drafts), [drafts]);

  const previewAmounts = useMemo(() => {
    const safePercentages: AllocationPercentages = {
      accommodation: 0,
      food: 0,
      transportation: 0,
      activities: 0,
      shopping: 0,
      emergency: 0,
    };
    for (const meta of BUDGET_CATEGORIES) {
      const n = Number((drafts[meta.key] ?? "").trim());
      safePercentages[meta.key] =
        Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    }
    return allocateBudgetMinor(totalBudgetMinor, safePercentages);
  }, [drafts, totalBudgetMinor]);

  const previewTotalMinor = useMemo(
    () =>
      BUDGET_CATEGORIES.reduce(
        (sum, meta) => sum + previewAmounts[meta.key],
        0
      ),
    [previewAmounts]
  );

  const isDirty = BUDGET_CATEGORIES.some(
    (meta) => String(allocations[meta.key]) !== drafts[meta.key].trim()
  );

  const handleChangePercent = (category: BudgetCategory, value: string) => {
    setSavedMessage(null);
    const digitsOnly = value.replace(/[^0-9]/g, "");
    setDrafts((prev) => ({ ...prev, [category]: digitsOnly }));
  };

  const handleSave = () => {
    if (!validation.isValid || !validation.parsed) return;
    onSave(validation.parsed);
    setSavedMessage("Custom allocations saved.");
  };

  const handleRestoreDefaults = () => {
    setSavedMessage("Restored default suggested allocations.");
    setDrafts(toDraftStrings(DEFAULT_ALLOCATIONS));
    onReset();
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.title, { color: colors.ink }]}>
            Budget Allocation
          </Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Suggested planning percentages — not actual destination prices.
            Customize them below so they total exactly 100%.
          </Text>
        </View>
        <View
          style={[
            styles.totalBadge,
            {
              backgroundColor: validation.isValid
                ? colors.successPale
                : colors.dangerPale,
              borderColor: validation.isValid ? colors.success : colors.danger,
            },
          ]}
        >
          <Text
            style={[
              styles.totalBadgeText,
              {
                color: validation.isValid ? colors.success : colors.danger,
              },
            ]}
          >
            Total: {validation.totalPercent}%
          </Text>
        </View>
      </View>

      {validation.totalError && (
        <View
          style={[
            styles.feedbackBanner,
            {
              backgroundColor: colors.dangerPale,
              borderColor: colors.danger,
            },
          ]}
          accessibilityRole="alert"
        >
          <Text style={[styles.feedbackText, { color: colors.danger }]}>
            {validation.totalError}
          </Text>
        </View>
      )}

      {savedMessage && !validation.totalError && (
        <View
          style={[
            styles.feedbackBanner,
            {
              backgroundColor: colors.successPale,
              borderColor: colors.success,
            },
          ]}
        >
          <Text style={[styles.feedbackText, { color: colors.success }]}>
            {savedMessage}
          </Text>
        </View>
      )}

      <View style={styles.list}>
        {BUDGET_CATEGORIES.map((meta) => {
          const fieldError = validation.fieldErrors[meta.key];
          const amountMinor = previewAmounts[meta.key];
          const catColor = colors.categoryColors[meta.key];

          return (
            <View
              key={meta.key}
              style={[
                styles.row,
                {
                  backgroundColor: colors.background,
                  borderColor: fieldError ? colors.danger : colors.border,
                },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.pale }]}>
                <Text style={{ color: catColor, fontSize: 16, fontWeight: "800" }}>
                  {meta.icon}
                </Text>
              </View>

              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.catLabel, { color: colors.ink }]}>
                  {meta.label}
                </Text>
                <Text style={[styles.catAmount, { color: colors.muted }]}>
                  {formatMoney(amountMinor, currency)}
                  {totalBudgetMinor > 0 && validation.isValid
                    ? ""
                    : totalBudgetMinor === 0
                      ? ` (${formatMoney(0, currency)} budget)`
                      : " (preview)"}
                </Text>
                {fieldError && (
                  <Text style={[styles.fieldError, { color: colors.danger }]}>
                    {fieldError}
                  </Text>
                )}
              </View>

              <View style={styles.inputGroup}>
                <TextInput
                  accessibilityLabel={`${meta.label} allocation percentage`}
                  value={drafts[meta.key]}
                  onChangeText={(val) => handleChangePercent(meta.key, val)}
                  keyboardType="number-pad"
                  maxLength={3}
                  style={[
                    styles.percentInput,
                    {
                      color: colors.ink,
                      backgroundColor: colors.surface,
                      borderColor: fieldError ? colors.danger : colors.border,
                    },
                  ]}
                />
                <Text style={[styles.percentSign, { color: colors.muted }]}>
                  %
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Reconciliation footer */}
      <View
        style={[
          styles.reconcileRow,
          { borderTopColor: colors.border },
        ]}
      >
        <Text style={[styles.reconcileLabel, { color: colors.muted }]}>
          Allocated Total ({isCustom ? "Custom" : "Default"})
        </Text>
        <Text
          style={[
            styles.reconcileValue,
            {
              color:
                previewTotalMinor === totalBudgetMinor
                  ? colors.success
                  : colors.warning,
            },
          ]}
        >
          {formatMoney(previewTotalMinor, currency)} /{" "}
          {formatMoney(totalBudgetMinor, currency)}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Restore default allocations"
          onPress={handleRestoreDefaults}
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
            Restore Defaults
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save allocations"
          disabled={!validation.isValid || !isDirty}
          onPress={handleSave}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: colors.accent,
              opacity: !validation.isValid || !isDirty ? 0.45 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.background }]}>
            Save Allocations
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
  },
  totalBadge: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  totalBadgeText: {
    fontSize: 12,
    fontWeight: "800",
  },
  feedbackBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: "700",
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  catLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  catAmount: {
    fontSize: 12,
    fontWeight: "600",
  },
  fieldError: {
    fontSize: 11,
    fontWeight: "600",
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  percentInput: {
    width: 60,
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "800",
  },
  percentSign: {
    fontSize: 14,
    fontWeight: "700",
  },
  reconcileRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 12,
    flexWrap: "wrap",
    gap: 6,
  },
  reconcileLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  reconcileValue: {
    fontSize: 13,
    fontWeight: "800",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
  },
  secondaryBtn: {
    flex: 1,
    minWidth: 140,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  primaryBtn: {
    flex: 1,
    minWidth: 140,
    minHeight: 46,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
