import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HomeColors } from "@/components/home/theme";
import { computeTripBudgetSummary } from "@/features/budget/budgetCalculations";
import { useTripBudget } from "@/features/budget/budgetStore";
import { formatMoney, toMinorUnits } from "@/features/budget/moneyUtils";
import { useTripStore } from "@/features/trips/tripStore";
import type { Expense, ExpenseFormData } from "@/types/expense";
import { AllocationEditor } from "./AllocationEditor";
import { BudgetAnalyticsSection } from "./BudgetAnalyticsSection";
import { BudgetInsightsSection } from "./BudgetInsightsSection";
import { BudgetSummaryCard } from "./BudgetSummaryCard";
import { BudgetWarningsBanner } from "./BudgetWarningsBanner";
import { DeleteExpenseDialog } from "./DeleteExpenseDialog";
import { ExpenseDetailModal } from "./ExpenseDetailModal";
import { ExpenseFormModal } from "./ExpenseFormModal";
import { ExpenseListSection } from "./ExpenseListSection";
import { getBudgetColors } from "./budgetTheme";

type BudgetTab = "overview" | "expenses" | "allocations";

type Props = {
  visible: boolean;
  onClose: () => void;
  colors: HomeColors;
  colorMode: "light" | "dark";
  onNavigateToTrips: () => void;
};

export function BudgetPlannerModal({
  visible,
  onClose,
  colors: baseColors,
  colorMode,
  onNavigateToTrips,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 760;
  const colors = useMemo(
    () => getBudgetColors(baseColors, colorMode),
    [baseColors, colorMode]
  );

  const { trips, loading, error } = useTripStore();
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BudgetTab>("overview");
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);

  // Derive active trip safely without stale references when trips change.
  const activeTrip = useMemo(() => {
    if (trips.length === 0) return null;
    return trips.find((t) => t.id === selectedTripId) ?? trips[0];
  }, [trips, selectedTripId]);

  const {
    expenses,
    allocations,
    isCustomAllocation,
    addExpense,
    updateExpense,
    deleteExpense,
    saveTripAllocations,
    resetTripAllocations,
  } = useTripBudget(activeTrip?.id ?? null);

  const summary = useMemo(() => {
    if (!activeTrip) return null;
    return computeTripBudgetSummary(activeTrip, expenses, allocations);
  }, [activeTrip, expenses, allocations]);

  const handleSelectTrip = (tripId: string) => {
    setSelectedTripId(tripId);
    setViewingExpense(null);
    setEditingExpense(null);
    setDeletingExpense(null);
    setShowExpenseForm(false);
  };

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setShowExpenseForm(true);
  };

  const handleOpenEditExpense = (expense: Expense) => {
    setViewingExpense(null);
    setEditingExpense(expense);
    setShowExpenseForm(true);
  };

  const handleSaveExpense = (formData: ExpenseFormData) => {
    if (!activeTrip) return;
    if (editingExpense) {
      updateExpense(activeTrip.id, editingExpense.id, activeTrip.currency, formData);
    } else {
      addExpense(activeTrip.id, activeTrip.currency, formData);
    }
    setShowExpenseForm(false);
    setEditingExpense(null);
  };

  const handleConfirmDelete = () => {
    if (!activeTrip || !deletingExpense) return;
    deleteExpense(activeTrip.id, deletingExpense.id);
    if (viewingExpense?.id === deletingExpense.id) {
      setViewingExpense(null);
    }
    setDeletingExpense(null);
  };

  const tabs: { key: BudgetTab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "expenses", label: `Expenses (${expenses.length})` },
    { key: "allocations", label: "Allocations" },
  ];

  return (
    <Modal
      visible={visible}
      transparent={isWide}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={[
          isWide ? styles.wideBackdrop : styles.mobileRoot,
          !isWide && {
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        {isWide && (
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Close budget planner"
            onPress={onClose}
          />
        )}

        <View
          style={[
            isWide ? styles.widePanel : styles.mobilePanel,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              maxHeight: isWide ? Math.min(height * 0.92, 860) : undefined,
            },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: colors.accent }]}>
                SMART BUDGET PLANNER
              </Text>
              <Text style={[styles.headerTitle, { color: colors.ink }]}>
                Trip Budget &amp; Expenses
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close budget planner"
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: colors.pale,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "800" }}>
                ✕
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.centerState}>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text style={[styles.stateBody, { color: colors.muted }]}>
                Loading your trips…
              </Text>
            </View>
          ) : error ? (
            <View style={styles.centerState}>
              <Text style={[styles.stateTitle, { color: colors.danger }]}>
                Unable to load trips
              </Text>
              <Text style={[styles.stateBody, { color: colors.muted }]}>
                {error}
              </Text>
            </View>
          ) : !activeTrip || !summary ? (
            <View style={styles.centerState}>
              <View
                style={[
                  styles.emptyIconWrap,
                  { backgroundColor: colors.pale, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.accent, fontSize: 28 }}>₹</Text>
              </View>
              <Text style={[styles.stateTitle, { color: colors.ink }]}>
                No trips yet
              </Text>
              <Text style={[styles.stateBody, { color: colors.muted }]}>
                Create a trip first to plan category allocations, monitor daily
                limits, and track your expenses.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go to My Trips"
                onPress={onNavigateToTrips}
                style={({ pressed }) => [
                  styles.emptyCta,
                  {
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.emptyCtaText, { color: colors.background }]}>
                  Go to My Trips →
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Trip selector */}
              <View
                style={[
                  styles.selectorWrap,
                  {
                    backgroundColor: colors.surface,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tripStrip}
                >
                  {trips.map((trip) => {
                    const selected = trip.id === activeTrip.id;
                    return (
                      <Pressable
                        key={trip.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => handleSelectTrip(trip.id)}
                        style={[
                          styles.tripChip,
                          {
                            backgroundColor: selected
                              ? colors.accent
                              : colors.background,
                            borderColor: selected
                              ? colors.accent
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.tripChipTitle,
                            {
                              color: selected ? colors.background : colors.ink,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {trip.title}
                        </Text>
                        <Text
                          style={[
                            styles.tripChipMeta,
                            {
                              color: selected
                                ? colors.background
                                : colors.muted,
                              opacity: selected ? 0.88 : 1,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {trip.destination.name} ·{" "}
                          {formatMoney(
                            toMinorUnits(trip.budget, trip.currency),
                            trip.currency
                          )}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Tabs */}
                <View style={styles.tabBar}>
                  {tabs.map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                      <Pressable
                        key={tab.key}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        onPress={() => setActiveTab(tab.key)}
                        style={[
                          styles.tabBtn,
                          {
                            backgroundColor: active
                              ? colors.pale
                              : "transparent",
                            borderColor: active ? colors.accent : "transparent",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.tabText,
                            { color: active ? colors.accent : colors.muted },
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Active tab body */}
              <ScrollView
                style={styles.bodyScroll}
                contentContainerStyle={styles.bodyContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {activeTab === "overview" && (
                  <>
                    <BudgetSummaryCard
                      trip={activeTrip}
                      summary={summary}
                      colors={colors}
                    />
                    <BudgetWarningsBanner
                      warnings={summary.warnings}
                      colors={colors}
                    />
                    <View style={styles.quickAddRow}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={handleOpenAddExpense}
                        style={({ pressed }) => [
                          styles.quickAddBtn,
                          {
                            backgroundColor: colors.accent,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.quickAddText,
                            { color: colors.background },
                          ]}
                        >
                          + Add Expense
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setActiveTab("allocations")}
                        style={({ pressed }) => [
                          styles.quickSecondaryBtn,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            opacity: pressed ? 0.85 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.quickSecondaryText,
                            { color: colors.ink },
                          ]}
                        >
                          Adjust Allocations
                        </Text>
                      </Pressable>
                    </View>
                    <BudgetInsightsSection
                      summary={summary}
                      currency={activeTrip.currency}
                      colors={colors}
                    />
                    <BudgetAnalyticsSection
                      summary={summary}
                      currency={activeTrip.currency}
                      colors={colors}
                    />
                  </>
                )}

                {activeTab === "expenses" && (
                  <>
                    <BudgetWarningsBanner
                      warnings={summary.warnings}
                      colors={colors}
                    />
                    <ExpenseListSection
                      expenses={expenses}
                      currency={activeTrip.currency}
                      colors={colors}
                      onAdd={handleOpenAddExpense}
                      onView={(expense) => setViewingExpense(expense)}
                      onEdit={handleOpenEditExpense}
                      onDelete={(expense) => setDeletingExpense(expense)}
                    />
                  </>
                )}

                {activeTab === "allocations" && (
                  <>
                    <BudgetWarningsBanner
                      warnings={summary.warnings.filter(
                        (w) => w.scope === "category"
                      )}
                      colors={colors}
                    />
                    <AllocationEditor
                      key={activeTrip.id}
                      totalBudgetMinor={summary.totalBudgetMinor}
                      currency={activeTrip.currency}
                      allocations={allocations}
                      isCustom={isCustomAllocation}
                      onSave={(next) => saveTripAllocations(activeTrip.id, next)}
                      onReset={() => resetTripAllocations(activeTrip.id)}
                      colors={colors}
                    />
                  </>
                )}
              </ScrollView>

              {/* Sub-modals scoped to active trip */}
              <ExpenseFormModal
                visible={showExpenseForm}
                trip={activeTrip}
                editingExpense={editingExpense}
                colors={colors}
                onSave={handleSaveExpense}
                onCancel={() => {
                  setShowExpenseForm(false);
                  setEditingExpense(null);
                }}
              />

              <ExpenseDetailModal
                expense={viewingExpense}
                currency={activeTrip.currency}
                colors={colors}
                onClose={() => setViewingExpense(null)}
                onEdit={handleOpenEditExpense}
                onDelete={(expense) => {
                  setViewingExpense(null);
                  setDeletingExpense(expense);
                }}
              />

              <DeleteExpenseDialog
                expense={deletingExpense}
                currency={activeTrip.currency}
                colors={colors}
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeletingExpense(null)}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  mobileRoot: {
    flex: 1,
  },
  mobilePanel: {
    flex: 1,
  },
  wideBackdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 24, 20, 0.64)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  widePanel: {
    width: "100%",
    maxWidth: 820,
    height: "90%",
    borderWidth: 1,
    borderRadius: 24,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "800",
    marginTop: 2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  selectorWrap: {
    borderBottomWidth: 1,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  tripStrip: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tripChip: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minWidth: 140,
    maxWidth: 230,
  },
  tripChipTitle: {
    fontSize: 13,
    fontWeight: "800",
  },
  tripChipMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
  },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  tabText: {
    fontSize: 12,
    fontWeight: "800",
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  quickAddRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
  },
  quickAddBtn: {
    flex: 1,
    minWidth: 150,
    minHeight: 46,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  quickAddText: {
    fontSize: 13,
    fontWeight: "800",
  },
  quickSecondaryBtn: {
    flex: 1,
    minWidth: 150,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  quickSecondaryText: {
    fontSize: 13,
    fontWeight: "700",
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 12,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stateTitle: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  stateBody: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 360,
  },
  emptyCta: {
    marginTop: 8,
    minHeight: 46,
    borderRadius: 100,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: "800",
  },
});
