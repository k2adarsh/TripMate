import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { CATEGORY_META_MAP } from "@/features/budget/budgetConstants";
import { formatMoney } from "@/features/budget/moneyUtils";
import { formatDateDisplay } from "@/features/trips/tripUtils";
import type { Expense } from "@/types/expense";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  expense: Expense | null;
  currency: string;
  colors: BudgetColors;
  onConfirm: () => void;
  onCancel: () => void;
};

export function DeleteExpenseDialog({
  expense,
  currency,
  colors,
  onConfirm,
  onCancel,
}: Props) {
  if (!expense) return null;
  const meta = CATEGORY_META_MAP[expense.category];

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Cancel delete expense"
          onPress={onCancel}
        />
        <View
          style={[
            styles.dialog,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              {
                backgroundColor: colors.dangerPale,
                borderColor: colors.danger,
              },
            ]}
          >
            <Text style={{ fontSize: 22, color: colors.danger, fontWeight: "900" }}>
              !
            </Text>
          </View>

          <Text style={[styles.title, { color: colors.ink }]}>
            Delete &ldquo;{expense.title}&rdquo;?
          </Text>

          <Text style={[styles.body, { color: colors.muted }]}>
            This expense will be removed from this trip and all totals will
            update immediately.
          </Text>

          <View
            style={[
              styles.summaryPill,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.summaryAmount, { color: colors.ink }]}>
              {formatMoney(expense.amountMinor, currency)}
            </Text>
            <Text style={[styles.summaryMeta, { color: colors.muted }]}>
              {meta.label} · {formatDateDisplay(expense.date, expense.date)}
            </Text>
          </View>

          <View style={styles.actions}>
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
              accessibilityLabel={`Confirm delete ${expense.title}`}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.dangerBtn,
                { backgroundColor: colors.danger, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.dangerBtnText, { color: "#FFFFFF" }]}>
                Delete
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(7, 24, 20, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 22,
    padding: 22,
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  summaryPill: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
    gap: 2,
  },
  summaryAmount: {
    fontSize: 17,
    fontWeight: "800",
  },
  summaryMeta: {
    fontSize: 12,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  dangerBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
