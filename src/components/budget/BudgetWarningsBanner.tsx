import { StyleSheet, Text, View } from "react-native";
import type { BudgetWarning } from "@/types/budget";
import type { BudgetColors } from "./budgetTheme";

type Props = {
  warnings: BudgetWarning[];
  colors: BudgetColors;
};

export function BudgetWarningsBanner({ warnings, colors }: Props) {
  if (warnings.length === 0) return null;

  return (
    <View style={styles.container} accessibilityRole="alert">
      {warnings.map((warning) => {
        const isDanger = warning.level === "danger";
        const bg = isDanger ? colors.dangerPale : colors.warningPale;
        const border = isDanger ? colors.danger : colors.warning;
        const text = isDanger ? colors.danger : colors.warning;

        return (
          <View
            key={warning.id}
            style={[
              styles.card,
              { backgroundColor: bg, borderColor: border },
            ]}
          >
            <View style={[styles.badge, { backgroundColor: border }]}>
              <Text style={[styles.badgeText, { color: colors.background }]}>
                {isDanger ? "!" : "▲"}
              </Text>
            </View>
            <View style={styles.body}>
              <Text style={[styles.title, { color: text }]}>
                {warning.title}
              </Text>
              <Text style={[styles.message, { color: colors.ink }]}>
                {warning.message}
              </Text>
            </View>
          </View>
        );
      })}
      <Text style={[styles.note, { color: colors.muted }]}>
        You can continue recording expenses even when over budget.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  badge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "900",
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: "800",
  },
  message: {
    fontSize: 12,
    lineHeight: 17,
  },
  note: {
    fontSize: 11,
    fontStyle: "italic",
    marginLeft: 4,
  },
});
