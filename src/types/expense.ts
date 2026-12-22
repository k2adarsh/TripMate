import type { BudgetCategory } from "@/types/budget";

export type Expense = {
  id: string;
  tripId: string;
  title: string;
  /** Amount stored in integer minor currency units (e.g. paise/cents) to avoid float errors. */
  amountMinor: number;
  category: BudgetCategory;
  /** ISO date string (YYYY-MM-DD). */
  date: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseFormData = {
  title: string;
  amount: string;
  category: BudgetCategory;
  date: string;
  notes: string;
};

export type ExpenseFormErrors = Partial<Record<keyof ExpenseFormData, string>>;

export type ExpenseSortField = "date" | "amount";
export type ExpenseSortDirection = "asc" | "desc";
export type ExpenseFilterCategory = "all" | BudgetCategory;
