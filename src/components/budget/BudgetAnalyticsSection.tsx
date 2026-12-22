import { StyleSheet, Text, View } from "react-native";
import { formatMoney, formatPercent } from "@/features/budget/moneyUtils";
import type { TripBudgetSummary } from "@/types/budget";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  summary: TripBudgetSummary;
  currency: string;
  colors: BudgetColors;
};

export function BudgetAnalyticsSection({ summary, currency, colors }: Props) {
  const spentTotal = summary.totalSpentMinor;
  const maxBarValue = Math.max(
    1,
    ...summary.allocations.map((a) => Math.max(a.allocatedMinor, a.spentMinor))
  );

  const remainingRatio =
    summary.totalBudgetMinor > 0
      ? Math.max(0, Math.min(100, (summary.remainingMinor / summary.totalBudgetMinor) * 100))
      : 0;
  const spentRatio =
    summary.totalBudgetMinor > 0
      ? Math.max(0, Math.min(100, (spentTotal / summary.totalBudgetMinor) * 100))
      : spentTotal > 0
        ? 100
        : 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: colors.ink }]}>
        Visual Analytics
      </Text>

      {/* Remaining vs Spent split indicator */}
      <View style={styles.block}>
        <View style={styles.blockHeader}>
          <Text style={[styles.blockTitle, { color: colors.ink }]}>
            Spent vs. Remaining
          </Text>
          <Text
            style={[
              styles.blockMeta,
              { color: summary.isOverBudget ? colors.danger : colors.success },
            ]}
          >
            {summary.isOverBudget
              ? `${formatMoney(Math.abs(summary.remainingMinor), currency)} over`
              : `${formatMoney(summary.remainingMinor, currency)} left`}
          </Text>
        </View>
        <View style={[styles.splitBar, { backgroundColor: colors.track }]}>
          {spentRatio > 0 && (
            <View
              style={{
                width: `${spentRatio}%`,
                height: "100%",
                backgroundColor: summary.isOverBudget
                  ? colors.danger
                  : colors.accent,
              }}
            />
          )}
          {remainingRatio > 0 && !summary.isOverBudget && (
            <View
              style={{
                width: `${remainingRatio}%`,
                height: "100%",
                backgroundColor: colors.successPale,
              }}
            />
          )}
        </View>
        <View style={styles.splitLegend}>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: summary.isOverBudget
                    ? colors.danger
                    : colors.accent,
                },
              ]}
            />
            <Text style={[styles.legendText, { color: colors.muted }]}>
              Spent: {formatMoney(spentTotal, currency)}
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: summary.isOverBudget
                    ? colors.dangerPale
                    : colors.successPale,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            />
            <Text style={[styles.legendText, { color: colors.muted }]}>
              Remaining:{" "}
              {formatMoney(Math.max(0, summary.remainingMinor), currency)}
            </Text>
          </View>
        </View>
      </View>

      {/* Category-wise spending distribution stacked bar */}
      <View style={styles.block}>
        <View style={styles.blockHeader}>
          <Text style={[styles.blockTitle, { color: colors.ink }]}>
            Spending Breakdown by Category
          </Text>
          <Text style={[styles.blockMeta, { color: colors.muted }]}>
            {formatMoney(spentTotal, currency)} total
          </Text>
        </View>

        {spentTotal === 0 ? (
          <View
            style={[
              styles.emptyBar,
              { backgroundColor: colors.track, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              No expenses recorded yet. Add an expense to see category shares.
            </Text>
          </View>
        ) : (
          <>
            <View style={[styles.stackedBar, { backgroundColor: colors.track }]}>
              {summary.allocations
                .filter((a) => a.spentMinor > 0)
                .map((alloc) => {
                  const share = (alloc.spentMinor / spentTotal) * 100;
                  return (
                    <View
                      key={alloc.category}
                      style={{
                        width: `${share}%`,
                        height: "100%",
                        backgroundColor: colors.categoryColors[alloc.category],
                      }}
                    />
                  );
                })}
            </View>
            <View style={styles.legendGrid}>
              {summary.allocations
                .filter((a) => a.spentMinor > 0)
                .map((alloc) => {
                  const share = (alloc.spentMinor / spentTotal) * 100;
                  return (
                    <View key={alloc.category} style={styles.legendItem}>
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: colors.categoryColors[alloc.category] },
                        ]}
                      />
                      <Text style={[styles.legendText, { color: colors.ink }]}>
                        {alloc.label}:{" "}
                        <Text style={{ fontWeight: "700" }}>
                          {formatMoney(alloc.spentMinor, currency)}
                        </Text>{" "}
                        ({formatPercent(share)})
                      </Text>
                    </View>
                  );
                })}
            </View>
          </>
        )}
      </View>

      {/* Allocated vs Actual per category */}
      <View style={styles.block}>
        <View style={styles.blockHeader}>
          <Text style={[styles.blockTitle, { color: colors.ink }]}>
            Allocated vs. Actual Spending
          </Text>
          <Text style={[styles.blockMeta, { color: colors.muted }]}>
            Target bar / Actual bar
          </Text>
        </View>

        <View style={styles.barsList}>
          {summary.allocations.map((alloc) => {
            const catColor = colors.categoryColors[alloc.category];
            const allocWidth = `${Math.max(0, (alloc.allocatedMinor / maxBarValue) * 100)}%` as const;
            const actualWidth = `${Math.max(0, (alloc.spentMinor / maxBarValue) * 100)}%` as const;
            const actualBarColor = alloc.isOverAllocated
              ? colors.danger
              : catColor;

            return (
              <View key={alloc.category} style={styles.catRow}>
                <View style={styles.catHeader}>
                  <Text style={[styles.catName, { color: colors.ink }]}>
                    {alloc.icon} {alloc.label}{" "}
                    <Text style={{ color: colors.muted, fontWeight: "600" }}>
                      ({alloc.percentage}%)
                    </Text>
                  </Text>
                  <Text
                    style={[
                      styles.catValues,
                      {
                        color: alloc.isOverAllocated
                          ? colors.danger
                          : colors.ink,
                      },
                    ]}
                  >
                    {formatMoney(alloc.spentMinor, currency)} /{" "}
                    {formatMoney(alloc.allocatedMinor, currency)}
                  </Text>
                </View>

                {/* Allocated reference track */}
                <View style={styles.dualBarWrap}>
                  <View style={[styles.miniTrack, { backgroundColor: colors.track }]}>
                    <View
                      style={[
                        styles.miniFill,
                        {
                          width: allocWidth,
                          backgroundColor: colors.border,
                        },
                      ]}
                    />
                  </View>
                  {/* Actual spend track */}
                  <View style={[styles.miniTrack, { backgroundColor: colors.track }]}>
                    <View
                      style={[
                        styles.miniFill,
                        {
                          width: actualWidth,
                          backgroundColor: actualBarColor,
                        },
                      ]}
                    />
                  </View>
                </View>

                <Text
                  style={[
                    styles.catFoot,
                    {
                      color: alloc.isOverAllocated
                        ? colors.danger
                        : colors.muted,
                    },
                  ]}
                >
                  {alloc.isOverAllocated
                    ? `Over by ${formatMoney(alloc.spentMinor - alloc.allocatedMinor, currency)}`
                    : `${formatMoney(alloc.remainingMinor, currency)} remaining`}
                  {alloc.utilizationPct !== null
                    ? ` · ${formatPercent(alloc.utilizationPct)} used`
                    : ""}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  block: {
    gap: 10,
  },
  blockHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  blockTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  blockMeta: {
    fontSize: 12,
    fontWeight: "700",
  },
  splitBar: {
    height: 14,
    borderRadius: 999,
    flexDirection: "row",
    overflow: "hidden",
  },
  splitLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  stackedBar: {
    height: 16,
    borderRadius: 999,
    flexDirection: "row",
    overflow: "hidden",
  },
  emptyBar: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 12,
  },
  emptyText: {
    fontSize: 12,
    textAlign: "center",
  },
  legendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
  },
  barsList: {
    gap: 12,
  },
  catRow: {
    gap: 4,
  },
  catHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  catName: {
    fontSize: 13,
    fontWeight: "700",
  },
  catValues: {
    fontSize: 12,
    fontWeight: "700",
  },
  dualBarWrap: {
    gap: 3,
  },
  miniTrack: {
    height: 7,
    borderRadius: 999,
    overflow: "hidden",
  },
  miniFill: {
    height: "100%",
    borderRadius: 999,
  },
  catFoot: {
    fontSize: 11,
  },
});
