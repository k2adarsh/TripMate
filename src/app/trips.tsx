import { getTripDates } from "@/features/itinerary/generateItinerary";
import { getItinerary, saveItinerary, deleteItinerary } from "@/features/itinerary/itineraryStore";
import { reconcileTripDates } from "@/features/itinerary/customizeItinerary";
import { DEFAULT_PREFERENCES, type TravelPreferences } from "@/types/itinerary";

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import type { ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  TripCard,
  type TripsThemeColors,
  type TripDisplay,
} from "@/components/trips/TripCard";
import { TripDetailsModal } from "@/components/trips/TripDetailsModal";
import { TripsEmptyState } from "@/components/trips/TripsEmptyState";
import { TripForm } from "@/components/trips/TripForm";
import { DeleteTripDialog } from "@/components/trips/DeleteTripDialog";
import { useThemeMode } from "@/context/theme-mode";
import { useSelectedDestination } from "@/features/destinations/selectedDestination";
import { useTripStore } from "@/features/trips/tripStore";
import { getDefaultFormData } from "@/features/trips/tripValidation";
import type { TripFormData, TripWithStatus } from "@/types/trip";

type FilterTab = "All" | "Upcoming" | "Ongoing" | "Completed";
type SortMode = "recent" | "soonest" | "budget";

const theme: Record<"light" | "dark", TripsThemeColors> = {
  light: {
    background: "#F7F8F5",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",
    ink: "#18302E",
    muted: "#687B76",
    border: "#E3EAE5",
    borderHighlight: "#FFFFFF",
    accent: "#157367",
    accentHover: "#115C52",
    coral: "#C27D2C",
    coralHover: "#A86920",
    pale: "#EAF4EF",
    paleCoral: "#FDF3E7",
    paleUnexpected: "#EAF4EF",
    success: "#157367",
    warning: "#C27D2C",
    error: "#C93B3B",
    unexpected: "#157367",
    unexpectedHover: "#115C52",
    unexpectedGlow: "rgba(21, 115, 103, 0.25)",
    gradientStart: "#157367",
    gradientMid: "#2A8C7D",
    gradientEnd: "#157367",
  },
  dark: {
    background: "#111D1B",
    surface: "#1C2B28",
    surfaceElevated: "#1C2B28",
    ink: "#F5F8F3",
    muted: "#A9BAB3",
    border: "#344640",
    borderHighlight: "#435952",
    accent: "#8ED5BD",
    accentHover: "#A4DFCB",
    coral: "#E5B472",
    coralHover: "#EFC58C",
    pale: "#294139",
    paleCoral: "#342A1B",
    paleUnexpected: "#294139",
    success: "#8ED5BD",
    warning: "#E5B472",
    error: "#FF7B7B",
    unexpected: "#8ED5BD",
    unexpectedHover: "#A4DFCB",
    unexpectedGlow: "rgba(142, 213, 189, 0.3)",
    gradientStart: "#8ED5BD",
    gradientMid: "#A4DFCB",
    gradientEnd: "#8ED5BD",
  },
};

const filterTabs: FilterTab[] = ["All", "Upcoming", "Ongoing", "Completed"];
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export default function TripsScreen() {
  const router = useRouter();
  const { plan } = useLocalSearchParams<{ plan?: string | string[] }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colorMode, toggleColorMode } = useThemeMode();
  const colors = theme[colorMode];
  const selectedDestination = useSelectedDestination();
  const { trips, loading, createTrip, updateTrip, deleteTrip, refresh } = useTripStore();

  const [filter, setFilter] = useState<FilterTab>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [toast, setToast] = useState<string | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<TripDisplay | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingTrip, setEditingTrip] = useState<TripWithStatus | null>(null);
  const [duplicateDraft, setDuplicateDraft] = useState<TripFormData | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<TripFormData | null>(null);
  const [deletingTrip, setDeletingTrip] = useState<TripWithStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modeHovered, setModeHovered] = useState(false);
  const [hoveredTab, setHoveredTab] = useState<FilterTab | null>(null);
  const [intro] = useState(() => new Animated.Value(0));
  const scrollViewRef = useRef<ScrollViewInstance>(null);

  const hydrated = useSyncExternalStore(subscribe, client, server);
  const isWide = width >= 760;
  const cardWidth: `${number}%` =
    width >= 1120 ? "31.8%" : isWide ? "48.5%" : "100%";

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useEffect(() => {
    Animated.timing(intro, {
      toValue: 1,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [intro]);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const filteredTrips = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const list = trips.filter((t) => {
      const matchesStatus = filter === "All" || t.status === filter;
      if (!matchesStatus) return false;
      if (!term) return true;
      return [
        t.title,
        t.destination.name,
        t.destination.region ?? "",
        t.destination.country ?? "",
      ].some((v) => v.toLowerCase().includes(term));
    });

    if (sortMode === "soonest") {
      return [...list].sort((a, b) => a.startDate.localeCompare(b.startDate));
    }
    if (sortMode === "budget") {
      return [...list].sort((a, b) => b.budget - a.budget);
    }
    return list;
  }, [trips, filter, searchQuery, sortMode]);

  const upcomingCount = trips.filter((t) => t.status === "Upcoming").length;
  const ongoingCount = trips.filter((t) => t.status === "Ongoing").length;
  const completedCount = trips.filter((t) => t.status === "Completed").length;

  const isEmpty = filteredTrips.length === 0 && !loading;

  const handleCreateTrip = async (data: TripFormData, preferences: TravelPreferences = DEFAULT_PREFERENCES) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const created = await createTrip(data);

      try {
        const itinerary = {
          tripId: created.id,
          preferences,
          days: getTripDates(created.startDate, created.endDate).map(date => ({
            date,
            activities: [],
            notes: "",
          })),
          archivedDays: [],
          pendingGeneration: true,
        };
        await saveItinerary(itinerary);
      } catch (error) {
        console.warn("Itinerary generation failed", error);
      }
      setShowForm(false);
      setPrefillDraft(null);
      showToast(`✓ "${created.title}" created`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditTrip = async (data: TripFormData) => {
    if (!editingTrip || submitting) return;
    setSubmitting(true);
    try {
      const updated = await updateTrip(editingTrip.id, data);

      try {
        const saved = await getItinerary(updated.id);

        if (saved) {
          await saveItinerary(reconcileTripDates(saved, updated));
        }
      } catch (error) {
        console.warn("Itinerary update failed", error);
      }
      setEditingTrip(null);
      setShowForm(false);
      showToast(`✓ "${updated.title}" updated`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTrip || deleting) return;
    setDeleting(true);
    const removedTitle = deletingTrip.title;
    try {
      await deleteTrip(deletingTrip.id);

      try {
        await deleteItinerary(deletingTrip.id);
      } catch (error) {
        console.warn("Itinerary cleanup failed", error);
      }
      setDeletingTrip(null);
      showToast(`✓ "${removedTitle}" deleted`);
    } finally {
      setDeleting(false);
    }
  };

  const openCreateForm = useCallback(() => {
    setEditingTrip(null);
    setDuplicateDraft(null);
    setPrefillDraft(
      selectedDestination
        ? { ...getDefaultFormData(), destination: selectedDestination }
        : { ...getDefaultFormData() }
    );
    setShowForm(true);
  }, [selectedDestination]);

  const planParam = Array.isArray(plan) ? plan[0] : plan;
  useEffect(() => {
    if (planParam === "1") {
      openCreateForm();
      router.setParams({ plan: "" });
    }
  }, [planParam, openCreateForm, router]);

  const openEditForm = (trip: TripDisplay) => {
    if ("budget" in trip) {
      setDuplicateDraft(null);
      setPrefillDraft(null);
      setEditingTrip(trip);
      setShowForm(true);
      setSelectedTrip(null);
    }
  };

  const openDuplicateForm = (trip: TripDisplay) => {
    if ("budget" in trip) {
      setEditingTrip(null);
      setPrefillDraft(null);
      setDuplicateDraft({
        title: `Copy of ${trip.title}`,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        budget: String(trip.budget),
        currency: trip.currency,
        travellers: String(trip.travellers),
        notes: trip.notes || "",
      });
      setShowForm(true);
      setSelectedTrip(null);
    }
  };

  const openDeleteDialog = (trip: TripDisplay) => {
    if ("budget" in trip) {
      setDeletingTrip(trip);
      setSelectedTrip(null);
    }
  };

  const statCards = [
    { label: "Upcoming", count: upcomingCount, color: colors.accent },
    { label: "Ongoing", count: ongoingCount, color: colors.warning },
    { label: "Completed", count: completedCount, color: colors.muted },
  ];

  if (!hydrated) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        ref={scrollViewRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.page,
          {
            paddingTop: Platform.OS === "web" ? 32 : insets.top + 20,
            paddingBottom: insets.bottom + 112,
          },
        ]}
      >
        <View style={styles.topBar}>
          <Text style={[styles.brand, { color: colors.accent }]}>
            ✳ TRIPMATE{" "}
            <Text style={{ color: colors.muted, fontWeight: "500" }}>
              / MY TRIPS
            </Text>
          </Text>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Dark mode"
            accessibilityState={{ checked: colorMode === "dark" }}
            onPress={toggleColorMode}
            onHoverIn={() => setModeHovered(true)}
            onHoverOut={() => setModeHovered(false)}
            style={({ pressed }) => [
              styles.modeToggle,
              {
                backgroundColor: modeHovered ? colors.pale : colors.surface,
                borderColor: modeHovered ? colors.accent : colors.border,
                opacity: pressed ? 0.75 : 1,
                transform: [{ translateY: modeHovered ? -2 : 0 }],
              },
            ]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.modeToggleText, { color: colors.ink }]}>
              {colorMode === "dark" ? "☾ Dark" : "☀ Light"}
            </Text>
          </Pressable>
        </View>

        <Animated.View
          style={{
            opacity: intro,
            transform: [
              {
                translateY: intro.interpolate({
                  inputRange: [0, 1],
                  outputRange: [14, 0],
                }),
              },
            ],
          }}
        >
          <View style={styles.headingWrap}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>
              YOUR PERSONAL TRAVEL LOG
            </Text>
            <Text style={[styles.heading, { color: colors.ink }]}>
              My Trips<Text style={{ color: colors.accent }}>.</Text>
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Plan, track, and relive every journey.
            </Text>
          </View>

          <View style={styles.summaryRow}>
            {statCards.map((stat) => (
              <View
                key={stat.label}
                style={[
                  styles.statCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.statNumber, { color: stat.color }]}>
                  {stat.count}
                </Text>
                <Text style={[styles.statLabel, { color: colors.muted }]}>
                  {stat.label}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.controlsRow}>
            <View style={styles.chips}>
              {filterTabs.map((tab) => {
                const active = filter === tab;
                const count =
                  tab === "All"
                    ? trips.length
                    : tab === "Upcoming"
                    ? upcomingCount
                    : tab === "Ongoing"
                    ? ongoingCount
                    : completedCount;
                return (
                  <Pressable
                    key={tab}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter ${tab} trips (${count})`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setFilter(tab)}
                    onHoverIn={() => setHoveredTab(tab)}
                    onHoverOut={() => setHoveredTab(null)}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: active
                          ? colors.accent
                          : hoveredTab === tab
                          ? colors.pale
                          : colors.surface,
                        borderColor: active ? colors.accent : colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.background : colors.ink },
                      ]}
                    >
                      {tab} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create new trip"
              onPress={openCreateForm}
              style={({ pressed }) => [
                styles.createBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            >
              <Text style={[styles.createBtnText, { color: colors.background }]}>
                + Create Trip
              </Text>
            </Pressable>
          </View>

          {trips.length > 0 && (
            <View style={styles.searchSortRow}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.accent, fontSize: 16 }}>⌕</Text>
                <TextInput
                  accessibilityLabel="Search your trips"
                  placeholder="Search trips or destinations..."
                  placeholderTextColor={colors.muted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={[styles.searchInput, { color: colors.ink }]}
                />
                {Boolean(searchQuery) && (
                  <Pressable
                    onPress={() => setSearchQuery("")}
                    accessibilityRole="button"
                    accessibilityLabel="Clear trip search"
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Text style={{ color: colors.muted, fontSize: 14, fontWeight: "700" }}>
                      ✕
                    </Text>
                  </Pressable>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cycle trip sort order"
                onPress={() =>
                  setSortMode((prev) =>
                    prev === "recent" ? "soonest" : prev === "soonest" ? "budget" : "recent"
                  )
                }
                style={({ pressed }) => [
                  styles.sortBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text style={[styles.sortBtnText, { color: colors.ink }]}>
                  Sort: {sortMode === "recent" ? "Recent" : sortMode === "soonest" ? "Soonest" : "Budget"}
                </Text>
              </Pressable>
            </View>
          )}
        </Animated.View>

        {Boolean(toast) && (
          <View
            style={[
              styles.toastBanner,
              { backgroundColor: colors.pale, borderColor: colors.accent },
            ]}
          >
            <Text style={[styles.toastText, { color: colors.accent }]}>{toast}</Text>
          </View>
        )}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>
              Loading trips…
            </Text>
          </View>
        ) : isEmpty ? (
          <View style={styles.emptyWrap}>
            {trips.length === 0 ? (
              <TripsEmptyState
                colors={colors}
                title="No trips planned yet"
                body="Create your first trip to start planning."
                ctaLabel="+ Create Trip"
                onExplore={openCreateForm}
              />
            ) : (
              <TripsEmptyState
                colors={colors}
                title={
                  searchQuery.trim()
                    ? `No trips matching "${searchQuery.trim()}"`
                    : `No ${filter.toLowerCase()} trips match your filter`
                }
                body="Clear your search or switch back to all trips."
                ctaLabel="Show All Trips"
                onExplore={() => {
                  setFilter("All");
                  setSearchQuery("");
                }}
              />
            )}
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredTrips.map((trip, index) => (
              <TripCard
                key={trip.id}
                trip={trip}
                colors={colors}
                width={cardWidth}
                index={index}
                onOpen={setSelectedTrip}
              />
            ))}
          </View>
        )}

        <Text style={[styles.footer, { color: colors.muted }]}>
          Every journey worth remembering starts here. ✳
        </Text>
      </ScrollView>

      <TripDetailsModal
        trip={selectedTrip}
        colors={colors}
        onClose={() => setSelectedTrip(null)}
        onEdit={openEditForm}
        onDuplicate={openDuplicateForm}
        onDelete={openDeleteDialog}
      />

      <Modal
        visible={showForm}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submitting) {
            setShowForm(false);
            setEditingTrip(null);
            setDuplicateDraft(null);
            setPrefillDraft(null);
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
          keyboardVerticalOffset={0}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <TripForm
              initialData={
                editingTrip
                  ? {
                      title: editingTrip.title,
                      destination: editingTrip.destination,
                      startDate: editingTrip.startDate,
                      endDate: editingTrip.endDate,
                      budget: String(editingTrip.budget),
                      currency: editingTrip.currency,
                      travellers: String(editingTrip.travellers),
                      notes: editingTrip.notes || "",
                    }
                  : duplicateDraft ?? prefillDraft ?? undefined
              }
              colors={colors}
              onSubmit={editingTrip ? handleEditTrip : handleCreateTrip}
              onCancel={() => {
                if (!submitting) {
                  setShowForm(false);
                  setEditingTrip(null);
                  setDuplicateDraft(null);
                  setPrefillDraft(null);
                }
              }}
              submitting={submitting}
              title={editingTrip ? "Edit Trip" : duplicateDraft ? "Duplicate Trip" : "Create Trip"}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <DeleteTripDialog
        trip={deletingTrip}
        colors={colors}
        onConfirm={handleDeleteConfirm}
        onCancel={() => !deleting && setDeletingTrip(null)}
        deleting={deleting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 1180,
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 42,
  },
  brand: {
    fontSize: 12,
    letterSpacing: 1.5,
    fontWeight: "800",
  },
  modeToggle: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  modeToggleText: {
    fontSize: 12,
    fontWeight: "800",
  },
  headingWrap: {
    marginBottom: 24,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2.3,
    marginBottom: 9,
  },
  heading: {
    fontSize: 43,
    lineHeight: 53,
    fontWeight: "800",
    letterSpacing: -2,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 25,
    marginTop: 5,
  },
  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 26,
  },
  statCard: {
    minWidth: 112,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  statNumber: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 17,
    paddingVertical: 10,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  createBtn: {
    borderRadius: 100,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  createBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  searchSortRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  searchBox: {
    flex: 1,
    minWidth: 220,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  sortBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: "center",
  },
  sortBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  toastBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginTop: 8,
  },
  toastText: {
    fontSize: 13,
    fontWeight: "700",
  },
  loading: {
    paddingVertical: 60,
    alignItems: "center",
    gap: 10,
  },
  loadingText: {
    fontSize: 15,
  },
  emptyWrap: {
    marginTop: 18,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 18,
    marginTop: 18,
  },
  footer: {
    textAlign: "center",
    fontSize: 12,
    marginTop: 44,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(17, 29, 27, 0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "90%",
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
});
