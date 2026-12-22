import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { CATEGORY_META_MAP } from "@/features/budget/budgetConstants";
import { formatMoney } from "@/features/budget/moneyUtils";
import type { TripBudgetSummary } from "@/types/budget";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  summary: TripBudgetSummary;
  currency: string;
  colors: BudgetColors;
};

export function BudgetInsightsSection({ summary, currency, colors }: Props) {
  const { width } = useWindowDimensions();
  const isCompact = width < 520;
  const { insights } = summary;

  const cards = [
    {
      label: "Suggested Daily Limit",
      value: formatMoney(insights.suggestedDailyLimitMinor, currency),
      note: insights.suggestedDailyNote,
      color: colors.ink,
    },
    {
      label: "Average Daily Spending",
      value:
        insights.averageDailySpentMinor === null
          ? "—"
          : formatMoney(insights.averageDailySpentMinor, currency),
      note: insights.averageDailyNote,
      color: colors.ink,
    },
    {
      label: "Remaining Daily Allowance",
      value:
        insights.remainingDailyAllowanceMinor === null
          ? "None"
          : formatMoney(insights.remainingDailyAllowanceMinor, currency),
      note: insights.remainingDailyNote,
      color:
        insights.remainingDailyAllowanceMinor === null
          ? colors.muted
          : summary.isOverBudget
            ? colors.danger
            : colors.success,
    },
    {
      label: "Per-Person Budget",
      value: formatMoney(insights.perPersonBudgetMinor, currency),
      note: `Split across ${summary.travellers} ${summary.travellers === 1 ? "traveller" : "travellers"}`,
      color: colors.ink,
    },
    {
      label: "Per-Person Expenses",
      value: formatMoney(insights.perPersonSpentMinor, currency),
      note: `Average spent per traveller`,
      color: summary.isOverBudget ? colors.danger : colors.ink,
    },
    {
      label: "Highest Spending Category",
      value: insights.highestCategory
        ? `${insights.highestCategory.icon} ${insights.highestCategory.label}`
        : "None yet",
      note: insights.highestCategory
        ? formatMoney(insights.highestCategory.amountMinor, currency)
        : "No expenses recorded",
      color: insights.highestCategory
        ? colors.categoryColors[insights.highestCategory.category]
        : colors.muted,
    },
    {
      label: "Highest Individual Expense",
      value: insights.highestExpense
        ? formatMoney(insights.highestExpense.amountMinor, currency)
        : "None yet",
      note: insights.highestExpense
        ? `${insights.highestExpense.title} · ${CATEGORY_META_MAP[insights.highestExpense.category].label}`
        : "No expenses recorded",
      color: insights.highestExpense ? colors.ink : colors.muted,
    },
  ];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>
          Smart Spending Insights
        </Text>
        <Text style={[styles.durationTag, { color: colors.muted }]}>
          {insights.tripStatus} · {insights.totalDays}{" "}
          {insights.totalDays === 1 ? "day" : "days"}
        </Text>
      </View>

      <View style={styles.grid}>
        {cards.map((item) => (
          <View
            key={item.label}
            style={[
              styles.tile,
              {
                width: isCompact ? "100%" : "48.2%",
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.label, { color: colors.muted }]}>
              {item.label}
            </Text>
            <Text
              style={[styles.value, { color: item.color }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {item.value}
            </Text>
            <Text style={[styles.note, { color: colors.muted }]}>
              {item.note}
            </Text>
          </View>
        ))}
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
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  durationTag: {
    fontSize: 12,
    fontWeight: "600",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tile: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 3,
    flexGrow: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
  },
  value: {
    fontSize: 16,
    fontWeight: "800",
  },
  note: {
    fontSize: 11,
    lineHeight: 15,
  },
});
