import {
  getLocalTodayISO,
  isValidISODate,
} from "@/features/trips/tripUtils";
import type {
  AllocationPercentages,
  BudgetCategory,
} from "@/types/budget";
import type { ExpenseFormData, ExpenseFormErrors } from "@/types/expense";
import { BUDGET_CATEGORIES, isBudgetCategory } from "./budgetConstants";
import {
  getCurrencyDecimals,
  hasValidAmountSyntax,
  parseAmountToMinorUnits,
} from "./moneyUtils";

export function validateExpenseForm(
  data: ExpenseFormData,
  currency: string
): ExpenseFormErrors {
  const errors: ExpenseFormErrors = {};

  if (!data.title.trim()) {
    errors.title = "Expense title is required";
  }

  const trimmedAmount = data.amount.trim();
  if (!trimmedAmount) {
    errors.amount = "Amount is required";
  } else if (trimmedAmount.startsWith("-")) {
    const unsigned = trimmedAmount.slice(1);
    errors.amount = hasValidAmountSyntax(unsigned, currency)
      ? "Amount cannot be negative"
      : "Enter a valid amount";
  } else if (!hasValidAmountSyntax(trimmedAmount, currency)) {
    errors.amount = "Enter a valid amount";
  } else {
    const minor = parseAmountToMinorUnits(trimmedAmount, currency);
    if (minor === null) {
      const decimals = getCurrencyDecimals(currency);
      errors.amount =
        decimals === 0
          ? `${currency} does not support decimal places`
          : `Enter up to ${decimals} decimal places`;
    } else if (minor <= 0) {
      errors.amount = "Amount must be greater than zero";
    }
  }

  if (!isBudgetCategory(data.category)) {
    errors.category = "Select a valid category";
  }

  if (!data.date.trim()) {
    errors.date = "Expense date is required";
  } else if (!isValidISODate(data.date.trim())) {
    errors.date = "Enter a valid date (YYYY-MM-DD)";
  }

  return errors;
}

export function hasExpenseFormErrors(errors: ExpenseFormErrors): boolean {
  return Object.values(errors).some((msg) => msg !== undefined);
}

export function getDefaultExpenseFormData(
  tripStartDate: string,
  tripEndDate: string
): ExpenseFormData {
  const today = getLocalTodayISO();
  const defaultDate =
    today >= tripStartDate && today <= tripEndDate ? today : tripStartDate;

  return {
    title: "",
    amount: "",
    category: "accommodation",
    date: defaultDate,
    notes: "",
  };
}

export type AllocationValidationResult = {
  isValid: boolean;
  totalPercent: number;
  fieldErrors: Partial<Record<BudgetCategory, string>>;
  totalError: string | null;
  parsed: AllocationPercentages | null;
};

/**
 * Validates draft percentage strings entered by the user.
 * Requires whole integers from 0 to 100 that sum strictly to 100%.
 */
export function validateAllocationDrafts(
  drafts: Record<BudgetCategory, string>
): AllocationValidationResult {
  const fieldErrors: Partial<Record<BudgetCategory, string>> = {};
  const parsed: AllocationPercentages = {
    accommodation: 0,
    food: 0,
    transportation: 0,
    activities: 0,
    shopping: 0,
    emergency: 0,
  };

  let total = 0;
  let allFieldsValid = true;

  for (const meta of BUDGET_CATEGORIES) {
    const raw = (drafts[meta.key] ?? "").trim();
    if (!raw) {
      fieldErrors[meta.key] = "Required";
      allFieldsValid = false;
      continue;
    }
    if (!/^\d+$/.test(raw)) {
      fieldErrors[meta.key] = "Use a whole number (0–100)";
      allFieldsValid = false;
      continue;
    }
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 0 || num > 100) {
      fieldErrors[meta.key] = "Must be between 0 and 100";
      allFieldsValid = false;
      continue;
    }
    parsed[meta.key] = num;
    total += num;
  }

  let totalError: string | null = null;
  if (total !== 100) {
    const diff = 100 - total;
    totalError =
      diff > 0
        ? `Total is ${total}%. Add ${diff}% more to reach 100%.`
        : `Total is ${total}%. Reduce by ${Math.abs(diff)}% to reach 100%.`;
  }

  const isValid = allFieldsValid && total === 100;
  return {
    isValid,
    totalPercent: total,
    fieldErrors,
    totalError,
    parsed: isValid ? parsed : null,
  };
}
