import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { formatMoney, formatPercent } from "@/features/budget/moneyUtils";
import { WARNING_THRESHOLD_PERCENT } from "@/features/budget/budgetConstants";
import type { TripBudgetSummary } from "@/types/budget";
import type { TripWithStatus } from "@/types/trip";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  trip: TripWithStatus;
  summary: TripBudgetSummary;
  colors: BudgetColors;
};

export function BudgetSummaryCard({ trip, summary, colors }: Props) {
  const { width } = useWindowDimensions();
  const isCompact = width < 520;

  const destinationLabel = [trip.destination.name, trip.destination.country]
    .filter(Boolean)
    .join(", ");

  const isHighUsage =
    summary.utilizationPct !== null &&
    summary.utilizationPct >= WARNING_THRESHOLD_PERCENT &&
    !summary.isOverBudget;

  const statusBarColor = summary.isOverBudget
    ? colors.danger
    : isHighUsage
      ? colors.warning
      : colors.accent;

  const fillWidthPercent: `${number}%` = summary.isZeroBudget
    ? summary.totalSpentMinor > 0
      ? "100%"
      : "0%"
    : `${Math.min(100, Math.max(0, summary.utilizationPct ?? 0))}%`;

  const utilizationLabel = summary.isZeroBudget
    ? summary.totalSpentMinor > 0
      ? `Over (${formatMoney(0, trip.currency)} budget)`
      : "No budget"
    : formatPercent(summary.utilizationPct ?? 0);

  const remainingColor = summary.isOverBudget
    ? colors.danger
    : isHighUsage
      ? colors.warning
      : colors.success;

  const metrics = [
    {
      label: "Total Budget",
      value: formatMoney(summary.totalBudgetMinor, trip.currency),
      color: colors.ink,
    },
    {
      label: "Total Expenses",
      value: formatMoney(summary.totalSpentMinor, trip.currency),
      color: summary.isOverBudget ? colors.danger : colors.ink,
    },
    {
      label: summary.isOverBudget ? "Over Budget By" : "Remaining Budget",
      value: summary.isOverBudget
        ? formatMoney(Math.abs(summary.remainingMinor), trip.currency)
        : formatMoney(summary.remainingMinor, trip.currency),
      color: remainingColor,
    },
    {
      label: "Budget Utilized",
      value: utilizationLabel,
      color: statusBarColor,
    },
    {
      label: "Travellers",
      value: `${summary.travellers} ${summary.travellers === 1 ? "person" : "people"}`,
      color: colors.ink,
    },
    {
      label: "Avg Budget / Traveller",
      value: formatMoney(summary.avgBudgetPerTravellerMinor, trip.currency),
      color: colors.ink,
    },
  ];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.tripTitle, { color: colors.ink }]}>
            {trip.title}
          </Text>
          <Text style={[styles.destination, { color: colors.muted }]}>
            ⌖ {destinationLabel} · {trip.datesDisplay} ({trip.duration})
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: colors.pale,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.statusText, { color: colors.accent }]}>
            {summary.insights.tripStatus} · {trip.currency}
          </Text>
        </View>
      </View>

      {/* Primary utilization progress bar */}
      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={[styles.progressLabel, { color: colors.muted }]}>
            Overall Budget Utilization
          </Text>
          <Text style={[styles.progressValue, { color: statusBarColor }]}>
            {formatMoney(summary.totalSpentMinor, trip.currency)} /{" "}
            {formatMoney(summary.totalBudgetMinor, trip.currency)} ({utilizationLabel})
          </Text>
        </View>
        <View
          style={[styles.track, { backgroundColor: colors.track }]}
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.min(100, Math.round(summary.utilizationPct ?? 0)),
            text: utilizationLabel,
          }}
        >
          <View
            style={[
              styles.fill,
              { width: fillWidthPercent, backgroundColor: statusBarColor },
            ]}
          />
        </View>
      </View>

      {/* Metrics grid */}
      <View style={styles.grid}>
        {metrics.map((metric) => (
          <View
            key={metric.label}
            style={[
              styles.metricBox,
              {
                width: isCompact ? "47.5%" : "31.5%",
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {metric.label}
            </Text>
            <Text
              style={[styles.metricValue, { color: metric.color }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {metric.value}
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
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  tripTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  destination: {
    fontSize: 13,
    lineHeight: 18,
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
  },
  progressSection: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  progressValue: {
    fontSize: 12,
    fontWeight: "800",
  },
  track: {
    height: 12,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metricBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
    flexGrow: 1,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  metricValue: {
    fontSize: 16,
    fontWeight: "800",
  },
});
