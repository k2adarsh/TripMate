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
  onClose: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
};

export function ExpenseDetailModal({
  expense,
  currency,
  colors,
  onClose,
  onEdit,
  onDelete,
}: Props) {
  if (!expense) return null;

  const meta = CATEGORY_META_MAP[expense.category];
  const catColor = colors.categoryColors[expense.category];

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close expense details"
          onPress={onClose}
        />

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.topRow}>
            <View
              style={[
                styles.catPill,
                { backgroundColor: colors.pale, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.catPillText, { color: catColor }]}>
                {meta.icon} {meta.label}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close expense details"
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "800" }}>
                ✕
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.title, { color: colors.ink }]}>
            {expense.title}
          </Text>

          <Text style={[styles.amount, { color: colors.accent }]}>
            {formatMoney(expense.amountMinor, currency)}{" "}
            <Text style={{ fontSize: 14, color: colors.muted }}>{currency}</Text>
          </Text>

          <View style={[styles.row, { borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.muted }]}>Date</Text>
            <Text style={[styles.value, { color: colors.ink }]}>
              {formatDateDisplay(expense.date, expense.date)}
            </Text>
          </View>

          <View style={[styles.row, { borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.muted }]}>Category</Text>
            <Text style={[styles.value, { color: colors.ink }]}>
              {meta.label}
            </Text>
          </View>

          <View style={[styles.row, { borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.muted }]}>Notes</Text>
            <Text
              style={[
                styles.value,
                { color: expense.notes ? colors.ink : colors.muted, flex: 1, textAlign: "right" },
              ]}
            >
              {expense.notes || "No notes added"}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onEdit(expense)}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.background }]}>
                Edit
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onDelete(expense)}
              style={({ pressed }) => [
                styles.dangerBtn,
                {
                  backgroundColor: colors.dangerPale,
                  borderColor: colors.danger,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.dangerBtnText, { color: colors.danger }]}>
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
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 24, 20, 0.68)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  panel: {
    width: "100%",
    maxWidth: 440,
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    gap: 12,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  catPill: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: "800",
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
  },
  amount: {
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  value: {
    fontSize: 13,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
  dangerBtn: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
});
