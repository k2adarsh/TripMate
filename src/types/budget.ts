import type { Expense } from "@/types/expense";
import type { TripStatus } from "@/types/trip";

export type BudgetCategory =
  | "accommodation"
  | "food"
  | "transportation"
  | "activities"
  | "shopping"
  | "emergency";

export type CategoryMeta = {
  key: BudgetCategory;
  label: string;
  icon: string;
  defaultPercent: number;
};

export type AllocationPercentages = Record<BudgetCategory, number>;

export type CategoryAllocation = {
  category: BudgetCategory;
  label: string;
  icon: string;
  percentage: number;
  allocatedMinor: number;
  spentMinor: number;
  remainingMinor: number;
  /** Null when allocatedMinor is 0. */
  utilizationPct: number | null;
  isOverAllocated: boolean;
};

export type BudgetWarning = {
  id: string;
  level: "warning" | "danger";
  scope: "total" | "category";
  category?: BudgetCategory;
  title: string;
  message: string;
};

export type HighestCategorySummary = {
  category: BudgetCategory;
  label: string;
  icon: string;
  amountMinor: number;
};

export type BudgetInsights = {
  totalDays: number;
  elapsedDays: number;
  remainingDays: number;
  tripStatus: TripStatus;
  suggestedDailyLimitMinor: number;
  suggestedDailyNote: string;
  /** Null when the trip has not started yet (elapsedDays === 0). */
  averageDailySpentMinor: number | null;
  averageDailyNote: string;
  /** Null when the trip is completed (remainingDays === 0). */
  remainingDailyAllowanceMinor: number | null;
  remainingDailyNote: string;
  perPersonBudgetMinor: number;
  perPersonSpentMinor: number;
  highestCategory: HighestCategorySummary | null;
  highestExpense: Expense | null;
};

export type TripBudgetSummary = {
  totalBudgetMinor: number;
  totalSpentMinor: number;
  remainingMinor: number;
  /** Null when totalBudgetMinor is 0 (avoids invalid/infinite percentages). */
  utilizationPct: number | null;
  travellers: number;
  avgBudgetPerTravellerMinor: number;
  allocations: CategoryAllocation[];
  warnings: BudgetWarning[];
  insights: BudgetInsights;
  isZeroBudget: boolean;
  isOverBudget: boolean;
};
