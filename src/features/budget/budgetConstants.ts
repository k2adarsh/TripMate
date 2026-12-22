import type {
  AllocationPercentages,
  BudgetCategory,
  CategoryMeta,
} from "@/types/budget";

export const WARNING_THRESHOLD_PERCENT = 80;

export const BUDGET_CATEGORIES: readonly CategoryMeta[] = [
  {
    key: "accommodation",
    label: "Accommodation",
    icon: "⌂",
    defaultPercent: 35,
  },
  {
    key: "food",
    label: "Food",
    icon: "♨",
    defaultPercent: 20,
  },
  {
    key: "transportation",
    label: "Transportation",
    icon: "⇄",
    defaultPercent: 20,
  },
  {
    key: "activities",
    label: "Activities",
    icon: "✦",
    defaultPercent: 15,
  },
  {
    key: "shopping",
    label: "Shopping",
    icon: "◇",
    defaultPercent: 5,
  },
  {
    key: "emergency",
    label: "Emergency",
    icon: "!",
    defaultPercent: 5,
  },
] as const;

export const DEFAULT_ALLOCATIONS: AllocationPercentages = {
  accommodation: 35,
  food: 20,
  transportation: 20,
  activities: 15,
  shopping: 5,
  emergency: 5,
};

export const CATEGORY_META_MAP: Record<BudgetCategory, CategoryMeta> =
  BUDGET_CATEGORIES.reduce(
    (acc, meta) => {
      acc[meta.key] = meta;
      return acc;
    },
    {} as Record<BudgetCategory, CategoryMeta>
  );

export function isBudgetCategory(value: string): value is BudgetCategory {
  return Object.prototype.hasOwnProperty.call(CATEGORY_META_MAP, value);
}

export function cloneAllocations(
  allocations: AllocationPercentages
): AllocationPercentages {
  return {
    accommodation: allocations.accommodation,
    food: allocations.food,
    transportation: allocations.transportation,
    activities: allocations.activities,
    shopping: allocations.shopping,
    emergency: allocations.emergency,
  };
}
