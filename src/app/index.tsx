import { useRef, useState, type ComponentRef } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExternalLink } from "@/components/external-link";
import { BudgetPlannerModal } from "@/components/budget/BudgetPlannerModal";
import { PlaceCard } from "@/components/places/PlaceCard";
import { DestinationSearch } from "@/components/home/DestinationSearch";
import { DestinationSuggestions } from "@/components/home/DestinationSuggestions";
import { QuickAction } from "@/components/home/QuickAction";
import { RecentDestinations } from "@/components/home/RecentDestinations";
import { RecentTrips } from "@/components/home/RecentTrips";
import { SelectedDestination } from "@/components/home/SelectedDestination";
import { homeTheme } from "@/components/home/theme";
import { WeatherSection } from "@/components/weather/WeatherSection";
import { mockDestinations, mockHomeTrips } from "@/data/mockDestinations";
import { useThemeMode } from "@/context/theme-mode";
import {
  clearRecentDestinations,
  clearSelectedDestination,
  formatDestinationLocation,
  setSelectedDestination,
  useRecentDestinations,
  useSelectedDestination,
} from "@/features/destinations/selectedDestination";
import {
  MIN_SEARCH_LENGTH,
  useDestinationSearch,
} from "@/features/destinations/useDestinationSearch";
import { filterPlacesByCategory } from "@/features/discovery/placeFilters";
import { useNearbyPlaces } from "@/features/discovery/useNearbyPlaces";
import { resolveNearbyPlace } from "@/features/places/placeRegistry";
import type { Destination } from "@/types/destination";

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colorMode, toggleColorMode } = useThemeMode();
  const colors = homeTheme[colorMode];

  const searchInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const search = useDestinationSearch();
  const selectedDestination = useSelectedDestination();
  const recentDestinations = useRecentDestinations();
  const nearby = useNearbyPlaces(selectedDestination);
  const [showSampleTrips, setShowSampleTrips] = useState(true);
  const [showBudgetPlanner, setShowBudgetPlanner] = useState(false);

  const isLiveSearchActive = search.trimmedQuery.length >= MIN_SEARCH_LENGTH;
  const selectedLocationLabel = selectedDestination
    ? formatDestinationLocation(selectedDestination)
    : "";
  const fullDestinationLabel = selectedDestination
    ? selectedLocationLabel
      ? `${selectedDestination.name}, ${selectedLocationLabel}`
      : selectedDestination.name
    : "";
  const attractionMatches = filterPlacesByCategory(nearby.places, "Attractions");
  const featuredLivePlaces = (
    attractionMatches.length > 0 ? attractionMatches : nearby.places
  )
    .slice(0, 4)
    .map((place) =>
      resolveNearbyPlace(
        place,
        fullDestinationLabel,
        selectedDestination?.name
      )
    );
  const showingFallbackCategories =
    attractionMatches.length === 0 && nearby.places.length > 0;

  const handleSelectDestination = (destination: Destination) => {
    setSelectedDestination(destination);
    search.clear();
    Keyboard.dismiss();
  };

  const handleChangeDestination = () => {
    search.clear();
    searchInputRef.current?.focus();
  };

  const handleClearDestination = () => {
    clearSelectedDestination();
  };

  const isWide = width >= 850;

  const cardWidth: `${number}%` =
    width >= 1100
      ? "23.5%"
      : width >= 650
        ? "48%"
        : "100%";

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + 20,
        paddingBottom: insets.bottom + 100,
        paddingHorizontal: width < 650 ? 18 : 32,
      }}
    >
      <View style={styles.page}>

        {/* Branding and profile */}

        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View
              style={[
                styles.logo,
                { backgroundColor: colors.accent },
              ]}
            >
              <Text
                style={{
                  color: colors.background,
                  fontSize: 25,
                }}
              >
                ✦
              </Text>
            </View>

            <View>
              <Text style={[styles.brand, { color: colors.ink }]}>
                TripMate
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Your journey starts here.
              </Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toggle color theme"
              onPress={toggleColorMode}
              style={[
                styles.iconButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={{ color: colors.accent, fontSize: 23 }}>
                {colorMode === "dark" ? "☀" : "☾"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              onPress={() => router.push("/profile")}
              style={[
                styles.iconButton,
                {
                  backgroundColor: colors.pale,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color: colors.accent,
                  fontWeight: "800",
                }}
              >
                ME
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Welcome and destination search */}

        <View
          style={[
            styles.hero,
            {
              backgroundColor: colors.pale,
              borderColor: colors.border,
              padding: isWide ? 38 : 18,
            },
          ]}
        >
          <Text style={[styles.eyebrow, { color: colors.accent }]}>
            DISCOVER. EXPLORE. EXPERIENCE.
          </Text>

          <Text
            style={[
              styles.heroTitle,
              {
                color: colors.ink,
                fontSize: isWide ? 48 : 32,
                lineHeight: isWide ? 56 : 39,
              },
            ]}
          >
            Where do you want to go?
          </Text>

          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Find your next favorite destination, explore new places
            and make every journey memorable.
          </Text>

          <DestinationSearch
            query={search.query}
            onChangeQuery={search.setQuery}
            onClear={search.clear}
            loading={search.loading}
            showMinLengthHint={search.status === "too-short"}
            colors={colors}
            inputRef={searchInputRef}
          />

          <DestinationSuggestions
            status={search.status}
            trimmedQuery={search.trimmedQuery}
            results={search.results}
            error={search.error}
            colors={colors}
            isDark={colorMode === "dark"}
            onSelect={handleSelectDestination}
            onRetry={search.retry}
            onClear={search.clear}
          />

          {!isLiveSearchActive && (
            <>
              <SelectedDestination
                destination={selectedDestination}
                colors={colors}
                onChange={handleChangeDestination}
                onClear={handleClearDestination}
                onExplore={() => router.push("/explore")}
              />

              <RecentDestinations
                destinations={recentDestinations}
                selectedId={selectedDestination?.id}
                colors={colors}
                onSelect={handleSelectDestination}
                onClear={clearRecentDestinations}
              />
            </>
          )}
        </View>

        {/* Quick actions */}

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            Quick actions
          </Text>

          <Text style={{ color: colors.muted }}>
            Everything you need for your next adventure.
          </Text>

          <View
            style={{
              flexDirection: isWide ? "row" : "column",
              gap: 14,
            }}
          >
            <QuickAction
              title="Explore Places"
              subtitle="Discover somewhere new"
              icon="⌖"
              colors={colors}
              onPress={() => router.push("/explore")}
            />

            <QuickAction
              title="Plan a Trip"
              subtitle={
                selectedDestination
                  ? `Start trip to ${selectedDestination.name}`
                  : "Organize your next journey"
              }
              icon="✈"
              colors={colors}
              onPress={() =>
                router.push({ pathname: "/trips", params: { plan: "1" } })
              }
            />

            <QuickAction
              title="Saved Places"
              subtitle="Revisit your favorites"
              icon="♡"
              colors={colors}
              onPress={() => router.push("/saved")}
            />

            <QuickAction
              title="Budget Planner"
              subtitle="Plan allocations & track expenses"
              icon="₹"
              colors={colors}
              onPress={() => setShowBudgetPlanner(true)}
            />
          </View>
        </View>

        {/* Live weather and destination attractions, or sample default */}

        {!isLiveSearchActive && selectedDestination ? (
          <>
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: colors.ink, flex: 1 },
                  ]}
                >
                  Weather in {selectedDestination.name}
                </Text>
              </View>

              <WeatherSection
                latitude={selectedDestination.latitude}
                longitude={selectedDestination.longitude}
                destinationName={fullDestinationLabel}
              />
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: colors.ink, flex: 1 },
                  ]}
                >
                  {showingFallbackCategories
                    ? `Nearby in ${selectedDestination.name}`
                    : `Popular attractions in ${selectedDestination.name}`}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/explore")}
                >
                  <Text
                    style={{ color: colors.accent, fontWeight: "700" }}
                  >
                    Explore {selectedDestination.name} →
                  </Text>
                </Pressable>
              </View>

              <Text style={{ color: colors.muted }}>
                {nearby.loading
                  ? `Finding real places around ${selectedDestination.name}…`
                  : nearby.error
                    ? "Nearby attractions could not be loaded right now."
                    : featuredLivePlaces.length > 0
                      ? showingFallbackCategories
                        ? `${featuredLivePlaces.length} nearby places · explore all ${nearby.places.length} results`
                        : `${featuredLivePlaces.length} nearby attractions · ${nearby.places.length} total places found`
                      : `No nearby places found within 3 km of ${selectedDestination.name}.`}
              </Text>

              {nearby.loading ? (
                <View
                  style={[
                    styles.stateCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <ActivityIndicator color={colors.accent} />
                  <Text style={{ color: colors.muted, fontSize: 14 }}>
                    Loading nearby attractions from OpenStreetMap…
                  </Text>
                </View>
              ) : nearby.error ? (
                <View
                  style={[
                    styles.stateCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={{ color: colors.ink, fontSize: 14, flex: 1 }}>
                    {nearby.error}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={nearby.retry}
                    style={[styles.smallButton, { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ color: colors.background, fontWeight: "700", fontSize: 13 }}>
                      Retry
                    </Text>
                  </Pressable>
                </View>
              ) : featuredLivePlaces.length === 0 ? (
                <View
                  style={[
                    styles.stateCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={{ color: colors.muted, fontSize: 14, flex: 1 }}>
                    Try exploring all categories or selecting a nearby city.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/explore")}
                    style={[styles.smallButton, { backgroundColor: colors.pale }]}
                  >
                    <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 13 }}>
                      Open Explore →
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View style={styles.cardGrid}>
                    {featuredLivePlaces.map((place, index) => (
                      <PlaceCard
                        key={place.id}
                        place={place}
                        colors={colors}
                        width={cardWidth}
                        index={index}
                        onOpen={(id) =>
                          router.push({
                            pathname: "/place/[id]",
                            params: { id, from: "home" },
                          })
                        }
                      />
                    ))}
                  </View>
                  <View style={styles.attributionRow}>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      Places data ©{" "}
                    </Text>
                    <ExternalLink
                      href="https://www.openstreetmap.org/copyright"
                      style={{ color: colors.accent, fontSize: 12 }}
                    >
                      OpenStreetMap contributors
                    </ExternalLink>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {" "}(ODbL)
                    </Text>
                  </View>
                </>
              )}
            </View>
          </>
        ) : !isLiveSearchActive ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.ink, flex: 1 },
                ]}
              >
                Popular destinations
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/explore")}
              >
                <Text
                  style={{ color: colors.accent, fontWeight: "700" }}
                >
                  Explore all →
                </Text>
              </Pressable>
            </View>

            <Text style={{ color: colors.muted }}>
              Search for a destination above to unlock live weather & nearby places, or browse {mockDestinations.length} sample highlights
            </Text>

            <View style={styles.cardGrid}>
              {mockDestinations.map((destination, index) => (
                <PlaceCard
                  key={destination.id}
                  place={destination}
                  colors={colors}
                  width={cardWidth}
                  index={index}
                  onOpen={(id) =>
                    router.push({
                      pathname: "/place/[id]",
                      params: { id, from: "home" },
                    })
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* Recent trips */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.ink, flex: 1 },
              ]}
            >
              Recent trips
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/trips")}
            >
              <Text style={{ color: colors.accent, fontWeight: "700" }}>
                My trips →
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={{ color: colors.muted, flex: 1 }}>
              Your journey at a glance
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toggle sample trips"
              onPress={() => setShowSampleTrips((value) => !value)}
              style={[
                styles.smallButton,
                { backgroundColor: colors.pale },
              ]}
            >
              <Text
                style={{ color: colors.accent, fontSize: 12, fontWeight: "700" }}
              >
                {showSampleTrips ? "Hide samples" : "Show samples"}
              </Text>
            </Pressable>
          </View>

          <RecentTrips
            trips={showSampleTrips ? mockHomeTrips : []}
            colors={colors}
            onPlan={() =>
              router.push({ pathname: "/trips", params: { plan: "1" } })
            }
          />
        </View>

        <Text
          style={{
            color: colors.muted,
            textAlign: "center",
            fontSize: 12,
            paddingVertical: 20,
          }}
        >
          {selectedDestination
            ? `TripMate · Live discovery for ${selectedDestination.name}`
            : "TripMate · Search a destination for live weather and nearby places"}
        </Text>

      </View>
    </ScrollView>

    <BudgetPlannerModal
      visible={showBudgetPlanner}
      onClose={() => setShowBudgetPlanner(false)}
      colors={colors}
      colorMode={colorMode}
      onNavigateToTrips={() => {
        setShowBudgetPlanner(false);
        router.push("/trips");
      }}
    />
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 1240,
    alignSelf: "center",
    gap: 28,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  brand: {
    fontSize: 24,
    fontWeight: "800",
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  topActions: {
    flexDirection: "row",
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    borderRadius: 24,
    borderWidth: 1,
    gap: 18,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },
  heroTitle: {
    fontWeight: "800",
    maxWidth: 760,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 24,
    maxWidth: 580,
  },
  section: {
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "800",
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  smallButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  stateCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    flexWrap: "wrap",
  },
  attributionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
});
