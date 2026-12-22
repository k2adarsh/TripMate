import { useMemo, useSyncExternalStore } from "react";
import type { AllocationPercentages } from "@/types/budget";
import type { Expense, ExpenseFormData } from "@/types/expense";
import { cloneAllocations, DEFAULT_ALLOCATIONS } from "./budgetConstants";
import { parseAmountToMinorUnits } from "./moneyUtils";

type BudgetStateSnapshot = {
  expensesByTrip: Record<string, Expense[]>;
  allocationsByTrip: Record<string, AllocationPercentages>;
};

const EMPTY_EXPENSES: readonly Expense[] = [];

let snapshot: BudgetStateSnapshot = {
  expensesByTrip: {},
  allocationsByTrip: {},
};

const listeners = new Set<() => void>();

function emit(next: BudgetStateSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): BudgetStateSnapshot {
  return snapshot;
}

function generateExpenseId(): string {
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Adds a new expense strictly scoped to tripId.
 */
export function addExpense(
  tripId: string,
  currency: string,
  formData: ExpenseFormData
): Expense {
  const amountMinor = parseAmountToMinorUnits(formData.amount, currency);
  if (amountMinor === null || amountMinor <= 0) {
    throw new Error("Invalid expense amount");
  }

  const now = new Date().toISOString();
  const expense: Expense = {
    id: generateExpenseId(),
    tripId,
    title: formData.title.trim(),
    amountMinor,
    category: formData.category,
    date: formData.date.trim(),
    notes: formData.notes.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  const existing = snapshot.expensesByTrip[tripId] ?? [];
  emit({
    ...snapshot,
    expensesByTrip: {
      ...snapshot.expensesByTrip,
      [tripId]: [expense, ...existing],
    },
  });

  return { ...expense };
}

/**
 * Updates an existing expense scoped strictly to tripId.
 */
export function updateExpense(
  tripId: string,
  expenseId: string,
  currency: string,
  formData: ExpenseFormData
): Expense {
  const existingList = snapshot.expensesByTrip[tripId];
  if (!existingList) throw new Error("Expense not found");

  const index = existingList.findIndex((e) => e.id === expenseId);
  if (index === -1) throw new Error("Expense not found");

  const amountMinor = parseAmountToMinorUnits(formData.amount, currency);
  if (amountMinor === null || amountMinor <= 0) {
    throw new Error("Invalid expense amount");
  }

  const current = existingList[index];
  const updated: Expense = {
    ...current,
    title: formData.title.trim(),
    amountMinor,
    category: formData.category,
    date: formData.date.trim(),
    notes: formData.notes.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };

  const nextList = [...existingList];
  nextList[index] = updated;

  emit({
    ...snapshot,
    expensesByTrip: {
      ...snapshot.expensesByTrip,
      [tripId]: nextList,
    },
  });

  return { ...updated };
}

/**
 * Deletes an expense belonging to tripId.
 */
export function deleteExpense(tripId: string, expenseId: string): void {
  const existingList = snapshot.expensesByTrip[tripId];
  if (!existingList) return;

  const nextList = existingList.filter((e) => e.id !== expenseId);
  if (nextList.length === existingList.length) return;

  emit({
    ...snapshot,
    expensesByTrip: {
      ...snapshot.expensesByTrip,
      [tripId]: nextList,
    },
  });
}

/**
 * Saves custom allocation percentages for a specific trip.
 */
export function saveTripAllocations(
  tripId: string,
  allocations: AllocationPercentages
): void {
  emit({
    ...snapshot,
    allocationsByTrip: {
      ...snapshot.allocationsByTrip,
      [tripId]: cloneAllocations(allocations),
    },
  });
}

/**
 * Restores default suggested allocation percentages for a specific trip.
 */
export function resetTripAllocations(tripId: string): void {
  if (!(tripId in snapshot.allocationsByTrip)) return;

  const nextAllocations = { ...snapshot.allocationsByTrip };
  delete nextAllocations[tripId];

  emit({
    ...snapshot,
    allocationsByTrip: nextAllocations,
  });
}

/**
 * Reactive hook returning expenses and allocations strictly scoped to tripId.
 * Data lives in memory for the current app session and stays isolated per trip.
 */
export function useTripBudget(tripId: string | null) {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const expenses = useMemo(
    () => (tripId ? (state.expensesByTrip[tripId] ?? EMPTY_EXPENSES) : EMPTY_EXPENSES),
    [state.expensesByTrip, tripId]
  );

  const isCustomAllocation = tripId ? tripId in state.allocationsByTrip : false;

  const allocations = useMemo(
    () =>
      tripId && state.allocationsByTrip[tripId]
        ? state.allocationsByTrip[tripId]
        : DEFAULT_ALLOCATIONS,
    [state.allocationsByTrip, tripId]
  );

  return {
    expenses,
    allocations,
    isCustomAllocation,
    addExpense,
    updateExpense,
    deleteExpense,
    saveTripAllocations,
    resetTripAllocations,
  };
}
