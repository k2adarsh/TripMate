import type { TripsThemeColors } from "@/components/trips/TripCard";
import type { HomeColors } from "@/components/home/theme";
import type { BudgetCategory } from "@/types/budget";

export type BudgetColors = HomeColors & {
  success: string;
  successPale: string;
  warning: string;
  warningPale: string;
  danger: string;
  dangerPale: string;
  track: string;
  categoryColors: Record<BudgetCategory, string>;
};

export function getBudgetColors(
  base: HomeColors,
  colorMode: "light" | "dark"
): BudgetColors {
  if (colorMode === "dark") {
    return {
      ...base,
      success: "#8ED5BD",
      successPale: "#203931",
      warning: "#E5B472",
      warningPale: "#3A2D1B",
      danger: "#FF8585",
      dangerPale: "#3D2124",
      track: "#263733",
      categoryColors: {
        accommodation: "#8ED5BD",
        food: "#E5B472",
        transportation: "#7CB7E8",
        activities: "#BFA2F0",
        shopping: "#F0A1B8",
        emergency: "#FF8585",
      },
    };
  }

  return {
    ...base,
    success: "#157367",
    successPale: "#E7F4EF",
    warning: "#B06D1C",
    warningPale: "#FDF3E4",
    danger: "#C13535",
    dangerPale: "#FCEAEA",
    track: "#E7EDE9",
    categoryColors: {
      accommodation: "#157367",
      food: "#C27D2C",
      transportation: "#2C6FB0",
      activities: "#6F4EAB",
      shopping: "#B54873",
      emergency: "#C13535",
    },
  };
}

/**
 * Adapts BudgetColors to TripsThemeColors so we can reuse the existing
 * TripDateSelector component without modifying files under src/components/trips/.
 */
export function toTripsThemeColors(colors: BudgetColors): TripsThemeColors {
  return {
    background: colors.background,
    surface: colors.surface,
    surfaceElevated: colors.surface,
    ink: colors.ink,
    muted: colors.muted,
    border: colors.border,
    borderHighlight: colors.border,
    accent: colors.accent,
    accentHover: colors.accent,
    coral: colors.warning,
    coralHover: colors.warning,
    pale: colors.pale,
    paleCoral: colors.warningPale,
    paleUnexpected: colors.pale,
    success: colors.success,
    warning: colors.warning,
    error: colors.danger,
    unexpected: colors.accent,
    unexpectedHover: colors.accent,
    unexpectedGlow: "rgba(21, 115, 103, 0.2)",
    gradientStart: colors.accent,
    gradientMid: colors.accent,
    gradientEnd: colors.accent,
  };
}
