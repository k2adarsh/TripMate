import {
  computeTripStatus,
  getInclusiveDayCount,
  getLocalTodayISO,
  parseISODate,
} from "@/features/trips/tripUtils";
import type {
  AllocationPercentages,
  BudgetCategory,
  BudgetInsights,
  BudgetWarning,
  CategoryAllocation,
  HighestCategorySummary,
  TripBudgetSummary,
} from "@/types/budget";
import type {
  Expense,
  ExpenseFilterCategory,
  ExpenseSortDirection,
  ExpenseSortField,
} from "@/types/expense";
import type { Trip } from "@/types/trip";
import { BUDGET_CATEGORIES, WARNING_THRESHOLD_PERCENT } from "./budgetConstants";
import { formatMoney, formatPercent, toMinorUnits } from "./moneyUtils";

const DAY_MS = 86_400_000;

function daysBetweenUTC(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO).getTime();
  const to = parseISODate(toISO).getTime();
  return Math.round((to - from) / DAY_MS);
}

/**
 * Splits totalBudgetMinor across categories using the Largest Remainder
 * (Hamilton) method so that sum(allocatedMinor) always equals totalBudgetMinor
 * exactly — zero rounding drift even for odd totals.
 */
export function allocateBudgetMinor(
  totalBudgetMinor: number,
  percentages: AllocationPercentages
): Record<BudgetCategory, number> {
  const safeTotal = Math.max(0, Math.round(totalBudgetMinor));
  const result: Record<BudgetCategory, number> = {
    accommodation: 0,
    food: 0,
    transportation: 0,
    activities: 0,
    shopping: 0,
    emergency: 0,
  };

  if (safeTotal === 0) return result;

  const entries = BUDGET_CATEGORIES.map((meta, index) => {
    const pct = Math.max(0, percentages[meta.key] ?? 0);
    const numerator = safeTotal * pct;
    const base = Math.floor(numerator / 100);
    const remainder = numerator % 100;
    return { key: meta.key, base, remainder, index };
  });

  let assigned = 0;
  for (const entry of entries) {
    result[entry.key] = entry.base;
    assigned += entry.base;
  }

  let leftover = safeTotal - assigned;
  if (leftover > 0) {
    const sorted = [...entries].sort((a, b) => {
      if (b.remainder !== a.remainder) return b.remainder - a.remainder;
      return a.index - b.index;
    });
    for (let i = 0; i < sorted.length && leftover > 0; i++) {
      result[sorted[i].key] += 1;
      leftover -= 1;
    }
  }

  return result;
}

export function computeTripBudgetSummary(
  trip: Pick<Trip, "startDate" | "endDate" | "budget" | "currency" | "travellers">,
  expenses: readonly Expense[],
  percentages: AllocationPercentages,
  todayISO: string = getLocalTodayISO()
): TripBudgetSummary {
  const totalBudgetMinor = Math.max(0, toMinorUnits(trip.budget, trip.currency));
  const travellers = Math.max(1, Math.trunc(trip.travellers || 1));

  const spentByCategory: Record<BudgetCategory, number> = {
    accommodation: 0,
    food: 0,
    transportation: 0,
    activities: 0,
    shopping: 0,
    emergency: 0,
  };

  let totalSpentMinor = 0;
  let highestExpense: Expense | null = null;

  for (const expense of expenses) {
    const safeAmount = Math.max(0, Math.round(expense.amountMinor));
    totalSpentMinor += safeAmount;
    spentByCategory[expense.category] += safeAmount;

    if (
      !highestExpense ||
      safeAmount > highestExpense.amountMinor ||
      (safeAmount === highestExpense.amountMinor &&
        expense.date > highestExpense.date)
    ) {
      highestExpense = expense;
    }
  }

  const remainingMinor = totalBudgetMinor - totalSpentMinor;
  const isZeroBudget = totalBudgetMinor === 0;
  const isOverBudget = totalSpentMinor > totalBudgetMinor;

  const utilizationPct =
    totalBudgetMinor > 0 ? (totalSpentMinor / totalBudgetMinor) * 100 : null;

  const avgBudgetPerTravellerMinor = Math.round(totalBudgetMinor / travellers);
  const perPersonSpentMinor = Math.round(totalSpentMinor / travellers);

  const allocatedByCategory = allocateBudgetMinor(totalBudgetMinor, percentages);

  let highestCategory: HighestCategorySummary | null = null;
  const allocations: CategoryAllocation[] = BUDGET_CATEGORIES.map((meta) => {
    const allocatedMinor = allocatedByCategory[meta.key];
    const spentMinor = spentByCategory[meta.key];
    const catRemaining = allocatedMinor - spentMinor;
    const catUtilization =
      allocatedMinor > 0 ? (spentMinor / allocatedMinor) * 100 : null;
    const isOverAllocated = spentMinor > allocatedMinor && spentMinor > 0;

    if (
      spentMinor > 0 &&
      (!highestCategory || spentMinor > highestCategory.amountMinor)
    ) {
      highestCategory = {
        category: meta.key,
        label: meta.label,
        icon: meta.icon,
        amountMinor: spentMinor,
      };
    }

    return {
      category: meta.key,
      label: meta.label,
      icon: meta.icon,
      percentage: percentages[meta.key] ?? 0,
      allocatedMinor,
      spentMinor,
      remainingMinor: catRemaining,
      utilizationPct: catUtilization,
      isOverAllocated,
    };
  });

  const insights = computeBudgetInsights({
    startDate: trip.startDate,
    endDate: trip.endDate,
    todayISO,
    totalBudgetMinor,
    totalSpentMinor,
    remainingMinor,
    isZeroBudget,
    perPersonBudgetMinor: avgBudgetPerTravellerMinor,
    perPersonSpentMinor,
    highestCategory,
    highestExpense,
  });

  const warnings = computeBudgetWarnings({
    totalBudgetMinor,
    totalSpentMinor,
    utilizationPct,
    allocations,
    currency: trip.currency,
  });

  return {
    totalBudgetMinor,
    totalSpentMinor,
    remainingMinor,
    utilizationPct,
    travellers,
    avgBudgetPerTravellerMinor,
    allocations,
    warnings,
    insights,
    isZeroBudget,
    isOverBudget,
  };
}

function resolveTripStatus(
  startDate: string,
  endDate: string,
  todayISO: string
): "Upcoming" | "Ongoing" | "Completed" {
  // Reuse computeTripStatus when evaluating against actual today; mirror identically for injected test dates.
  if (todayISO === getLocalTodayISO()) {
    return computeTripStatus(startDate, endDate);
  }
  if (todayISO < startDate) return "Upcoming";
  if (todayISO > endDate) return "Completed";
  return "Ongoing";
}

function computeBudgetInsights(params: {
  startDate: string;
  endDate: string;
  todayISO: string;
  totalBudgetMinor: number;
  totalSpentMinor: number;
  remainingMinor: number;
  isZeroBudget: boolean;
  perPersonBudgetMinor: number;
  perPersonSpentMinor: number;
  highestCategory: HighestCategorySummary | null;
  highestExpense: Expense | null;
}): BudgetInsights {
  const {
    startDate,
    endDate,
    todayISO,
    totalBudgetMinor,
    totalSpentMinor,
    remainingMinor,
    isZeroBudget,
    perPersonBudgetMinor,
    perPersonSpentMinor,
    highestCategory,
    highestExpense,
  } = params;

  const totalDays = getInclusiveDayCount(startDate, endDate);
  const tripStatus = resolveTripStatus(startDate, endDate, todayISO);
  const dayLabel = totalDays === 1 ? "1 day" : `${totalDays} days`;

  // Suggested daily spending limit = Total budget / Total trip days
  const suggestedDailyLimitMinor = isZeroBudget
    ? 0
    : Math.round(totalBudgetMinor / totalDays);
  const suggestedDailyNote = isZeroBudget
    ? "No budget set"
    : `Total budget ÷ ${dayLabel}`;

  let elapsedDays = 0;
  let remainingDays = 0;
  let averageDailySpentMinor: number | null = null;
  let averageDailyNote = "";
  let remainingDailyAllowanceMinor: number | null = null;
  let remainingDailyNote = "";

  if (tripStatus === "Upcoming") {
    elapsedDays = 0;
    remainingDays = totalDays;

    // Avoid dividing by 0 elapsed days.
    averageDailySpentMinor = null;
    averageDailyNote =
      totalSpentMinor > 0
        ? "Trip hasn't started (pre-trip spending logged)"
        : "Trip hasn't started yet";

    if (isZeroBudget) {
      remainingDailyAllowanceMinor = 0;
      remainingDailyNote = "No budget set";
    } else if (remainingMinor <= 0) {
      remainingDailyAllowanceMinor = 0;
      remainingDailyNote = "Budget already exhausted before trip";
    } else {
      remainingDailyAllowanceMinor = Math.round(remainingMinor / remainingDays);
      remainingDailyNote = `Remaining ÷ ${dayLabel} planned`;
    }
  } else if (tripStatus === "Ongoing") {
    elapsedDays = Math.min(
      totalDays,
      Math.max(1, daysBetweenUTC(startDate, todayISO) + 1)
    );
    remainingDays = Math.min(
      totalDays,
      Math.max(1, daysBetweenUTC(todayISO, endDate) + 1)
    );

    // Average daily spending = Expenses / Elapsed trip days
    averageDailySpentMinor = Math.round(totalSpentMinor / elapsedDays);
    averageDailyNote =
      totalDays === 1
        ? "Single-day trip (today)"
        : `Expenses ÷ ${elapsedDays} elapsed ${elapsedDays === 1 ? "day" : "days"}`;

    // Remaining daily allowance = Remaining budget / Remaining trip days
    if (isZeroBudget) {
      remainingDailyAllowanceMinor = 0;
      remainingDailyNote = "No budget set";
    } else if (remainingMinor <= 0) {
      remainingDailyAllowanceMinor = 0;
      remainingDailyNote = "Over budget — no allowance left";
    } else {
      remainingDailyAllowanceMinor = Math.round(remainingMinor / remainingDays);
      remainingDailyNote = `Remaining ÷ ${remainingDays} ${remainingDays === 1 ? "day" : "days"} left (incl. today)`;
    }
  } else {
    // Completed trip
    elapsedDays = totalDays;
    remainingDays = 0;

    averageDailySpentMinor = Math.round(totalSpentMinor / totalDays);
    averageDailyNote = `Expenses ÷ ${dayLabel}`;

    remainingDailyAllowanceMinor = null;
    remainingDailyNote = "Trip completed — no future daily allowance remains";
  }

  return {
    totalDays,
    elapsedDays,
    remainingDays,
    tripStatus,
    suggestedDailyLimitMinor,
    suggestedDailyNote,
    averageDailySpentMinor,
    averageDailyNote,
    remainingDailyAllowanceMinor,
    remainingDailyNote,
    perPersonBudgetMinor,
    perPersonSpentMinor,
    highestCategory,
    highestExpense,
  };
}

function computeBudgetWarnings(params: {
  totalBudgetMinor: number;
  totalSpentMinor: number;
  utilizationPct: number | null;
  allocations: CategoryAllocation[];
  currency: string;
}): BudgetWarning[] {
  const { totalBudgetMinor, totalSpentMinor, utilizationPct, allocations, currency } =
    params;
  const warnings: BudgetWarning[] = [];

  if (totalBudgetMinor === 0 && totalSpentMinor > 0) {
    warnings.push({
      id: "total-over-zero-budget",
      level: "danger",
      scope: "total",
      title: "Over Zero Budget",
      message: `You've recorded ${formatMoney(totalSpentMinor, currency)} against a zero budget.`,
    });
  } else if (totalBudgetMinor > 0 && totalSpentMinor > totalBudgetMinor) {
    const overBy = totalSpentMinor - totalBudgetMinor;
    warnings.push({
      id: "total-exceeded",
      level: "danger",
      scope: "total",
      title: "Total Budget Exceeded",
      message: `Spending is ${formatMoney(overBy, currency)} over your ${formatMoney(totalBudgetMinor, currency)} budget (${formatPercent(utilizationPct ?? 0)}).`,
    });
  } else if (
    totalBudgetMinor > 0 &&
    totalSpentMinor * 100 >= totalBudgetMinor * WARNING_THRESHOLD_PERCENT
  ) {
    const left = totalBudgetMinor - totalSpentMinor;
    warnings.push({
      id: "total-threshold",
      level: "warning",
      scope: "total",
      title: `${WARNING_THRESHOLD_PERCENT}%+ of Budget Used`,
      message: `You've used ${formatPercent(utilizationPct ?? 0)} of your budget. ${formatMoney(left, currency)} remains.`,
    });
  }

  for (const alloc of allocations) {
    if (alloc.isOverAllocated) {
      const overBy = alloc.spentMinor - alloc.allocatedMinor;
      warnings.push({
        id: `category-exceeded-${alloc.category}`,
        level: totalBudgetMinor === 0 ? "warning" : "danger",
        scope: "category",
        category: alloc.category,
        title: `${alloc.label} Over Allocation`,
        message: `Spent ${formatMoney(alloc.spentMinor, currency)} vs ${formatMoney(alloc.allocatedMinor, currency)} allocated (${formatMoney(overBy, currency)} over).`,
      });
    }
  }

  return warnings;
}

export function filterAndSortExpenses(
  expenses: readonly Expense[],
  filterCategory: ExpenseFilterCategory,
  sortField: ExpenseSortField,
  sortDirection: ExpenseSortDirection
): Expense[] {
  const filtered =
    filterCategory === "all"
      ? [...expenses]
      : expenses.filter((e) => e.category === filterCategory);

  const factor = sortDirection === "asc" ? 1 : -1;

  filtered.sort((a, b) => {
    if (sortField === "amount") {
      if (a.amountMinor !== b.amountMinor) {
        return (a.amountMinor - b.amountMinor) * factor;
      }
      return b.date.localeCompare(a.date);
    }
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date) * factor;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  return filtered;
}
