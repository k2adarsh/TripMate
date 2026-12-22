import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  BUDGET_CATEGORIES,
  CATEGORY_META_MAP,
} from "@/features/budget/budgetConstants";
import { filterAndSortExpenses } from "@/features/budget/budgetCalculations";
import { formatMoney } from "@/features/budget/moneyUtils";
import { formatDateDisplay } from "@/features/trips/tripUtils";
import type {
  Expense,
  ExpenseFilterCategory,
  ExpenseSortDirection,
  ExpenseSortField,
} from "@/types/expense";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  expenses: readonly Expense[];
  currency: string;
  colors: BudgetColors;
  onAdd: () => void;
  onView: (expense: Expense) => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
};

export function ExpenseListSection({
  expenses,
  currency,
  colors,
  onAdd,
  onView,
  onEdit,
  onDelete,
}: Props) {
  const [filterCategory, setFilterCategory] =
    useState<ExpenseFilterCategory>("all");
  const [sortField, setSortField] = useState<ExpenseSortField>("date");
  const [sortDirection, setSortDirection] =
    useState<ExpenseSortDirection>("desc");

  const visibleExpenses = useMemo(
    () =>
      filterAndSortExpenses(expenses, filterCategory, sortField, sortDirection),
    [expenses, filterCategory, sortField, sortDirection]
  );

  const visibleTotalMinor = useMemo(
    () => visibleExpenses.reduce((sum, e) => sum + e.amountMinor, 0),
    [visibleExpenses]
  );

  const handleSortPress = (field: ExpenseSortField) => {
    if (sortField === field) {
      setSortDirection((dir) => (dir === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  return (
    <View style={styles.container}>
      {/* Top action bar */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: colors.ink }]}>
            Recorded Expenses
          </Text>
          <Text style={[styles.subheading, { color: colors.muted }]}>
            {visibleExpenses.length}{" "}
            {visibleExpenses.length === 1 ? "item" : "items"} ·{" "}
            {formatMoney(visibleTotalMinor, currency)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add expense"
          onPress={onAdd}
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[styles.addBtnText, { color: colors.background }]}>
            + Add Expense
          </Text>
        </Pressable>
      </View>

      {/* Category filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: filterCategory === "all" }}
          onPress={() => setFilterCategory("all")}
          style={[
            styles.chip,
            {
              backgroundColor:
                filterCategory === "all" ? colors.accent : colors.surface,
              borderColor:
                filterCategory === "all" ? colors.accent : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              {
                color:
                  filterCategory === "all" ? colors.background : colors.ink,
              },
            ]}
          >
            All ({expenses.length})
          </Text>
        </Pressable>

        {BUDGET_CATEGORIES.map((meta) => {
          const active = filterCategory === meta.key;
          const count = expenses.filter((e) => e.category === meta.key).length;
          return (
            <Pressable
              key={meta.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setFilterCategory(meta.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.accent : colors.surface,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.background : colors.ink },
                ]}
              >
                {meta.icon} {meta.label}
                {count > 0 ? ` (${count})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Sort controls */}
      <View style={styles.sortRow}>
        <Text style={[styles.sortLabel, { color: colors.muted }]}>Sort by:</Text>
        {(["date", "amount"] as const).map((field) => {
          const active = sortField === field;
          const arrow = active ? (sortDirection === "desc" ? " ↓" : " ↑") : "";
          return (
            <Pressable
              key={field}
              accessibilityRole="button"
              accessibilityLabel={`Sort by ${field}`}
              accessibilityState={{ selected: active }}
              onPress={() => handleSortPress(field)}
              style={[
                styles.sortChip,
                {
                  backgroundColor: active ? colors.pale : colors.surface,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.sortChipText,
                  { color: active ? colors.accent : colors.ink },
                ]}
              >
                {field === "date" ? "Date" : "Amount"}
                {arrow}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Expense list or empty state */}
      {visibleExpenses.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            {expenses.length === 0
              ? "No expenses recorded yet"
              : "No expenses in this category"}
          </Text>
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            {expenses.length === 0
              ? "Tap '+ Add Expense' to start tracking what you spend on this trip."
              : "Try selecting 'All' or choose another category filter."}
          </Text>
          {expenses.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={onAdd}
              style={[styles.emptyBtn, { backgroundColor: colors.pale }]}
            >
              <Text style={[styles.emptyBtnText, { color: colors.accent }]}>
                Add first expense
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setFilterCategory("all")}
              style={[styles.emptyBtn, { backgroundColor: colors.pale }]}
            >
              <Text style={[styles.emptyBtnText, { color: colors.accent }]}>
                Show all categories
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.list}>
          {visibleExpenses.map((expense) => {
            const meta = CATEGORY_META_MAP[expense.category];
            const catColor = colors.categoryColors[expense.category];
            return (
              <View
                key={expense.id}
                style={[
                  styles.row,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View details for ${expense.title}`}
                  onPress={() => onView(expense)}
                  style={styles.rowMain}
                >
                  <View
                    style={[styles.iconBox, { backgroundColor: colors.pale }]}
                  >
                    <Text style={{ color: catColor, fontSize: 17, fontWeight: "800" }}>
                      {meta.icon}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.expenseTitle, { color: colors.ink }]}
                      numberOfLines={1}
                    >
                      {expense.title}
                    </Text>
                    <Text
                      style={[styles.expenseMeta, { color: colors.muted }]}
                      numberOfLines={1}
                    >
                      {meta.label} · {formatDateDisplay(expense.date, expense.date)}
                    </Text>
                  </View>
                  <Text style={[styles.expenseAmount, { color: colors.ink }]}>
                    {formatMoney(expense.amountMinor, currency)}
                  </Text>
                </Pressable>

                <View
                  style={[styles.rowActions, { borderTopColor: colors.border }]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View ${expense.title}`}
                    onPress={() => onView(expense)}
                    style={styles.actionLink}
                    hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                  >
                    <Text style={[styles.actionText, { color: colors.muted }]}>
                      Details
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${expense.title}`}
                    onPress={() => onEdit(expense)}
                    style={styles.actionLink}
                    hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                  >
                    <Text style={[styles.actionText, { color: colors.accent }]}>
                      Edit
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${expense.title}`}
                    onPress={() => onDelete(expense)}
                    style={styles.actionLink}
                    hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                  >
                    <Text style={[styles.actionText, { color: colors.danger }]}>
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  heading: {
    fontSize: 16,
    fontWeight: "800",
  },
  subheading: {
    fontSize: 12,
    fontWeight: "600",
  },
  addBtn: {
    minHeight: 42,
    borderRadius: 100,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sortLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  sortChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    maxWidth: 320,
  },
  emptyBtn: {
    marginTop: 6,
    borderRadius: 100,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  list: {
    gap: 10,
  },
  row: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
  },
  rowMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  expenseTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  expenseMeta: {
    fontSize: 12,
  },
  expenseAmount: {
    fontSize: 15,
    fontWeight: "800",
  },
  rowActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  actionLink: {
    paddingVertical: 2,
  },
  actionText: {
    fontSize: 12,
    fontWeight: "800",
  },
});
