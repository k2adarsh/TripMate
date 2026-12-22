import { ItineraryPlanner } from "@/components/itinerary/ItineraryPlanner";
import { Image } from "expo-image";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  Animated,
  Easing,
} from "react-native";
import type { TripsThemeColors } from "@/components/trips/TripCard";
import type { TripWithStatus } from "@/types/trip";
import type { Trip } from "@/data/mockTrips";
import { formatBudget, getInclusiveDayCount, getRelativeTimingLabel } from "@/features/trips/tripUtils";
import { useState, useEffect } from "react";

type TripDisplay = Trip | TripWithStatus;

type Props = {
  trip: TripDisplay | null;
  colors: TripsThemeColors;
  onClose: () => void;
  onEdit?: (trip: TripDisplay) => void;
  onDuplicate?: (trip: TripDisplay) => void;
  onDelete?: (trip: TripDisplay) => void;
};

export function TripDetailsModal({
  trip,
  colors,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
}: Props) {
  const { height } = useWindowDimensions();
  const panelMaxHeight = Math.min(
    Math.round(height * 0.9),
    Math.max(height - 48, 240),
  );
  const imageHeight = height < 700 ? 132 : 210;

  const [animValue] = useState(() => new Animated.Value(0));
  const [tiltAnim] = useState(() => new Animated.Value(0));
  const [contentAnim] = useState(() => new Animated.Value(0));
  const [sheenAnim] = useState(() => new Animated.Value(0));

  // Animation on mount / trip change - 3D tilt entrance
  useEffect(() => {
    if (!trip) return;
    Animated.parallel([
      Animated.timing(animValue, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(tiltAnim, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: false,
      }),
      Animated.timing(contentAnim, {
        toValue: 1,
        duration: 350,
        delay: 100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(sheenAnim, {
        toValue: 1,
        duration: 800,
        delay: 200,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    ]).start();
  }, [trip, animValue, tiltAnim, contentAnim, sheenAnim]);

  if (!trip) return null;

  const isUserTrip = "budget" in trip;
  const fallbackImages = [
    require("@/assets/images/places/attraction.jpg"),
    require("@/assets/images/places/park.jpg"),
    require("@/assets/images/places/hotel.jpg"),
    require("@/assets/images/places/cafe.jpg"),
  ];
  const displayImage = isUserTrip
    ? fallbackImages[Math.abs(trip.destination.id) % fallbackImages.length]
    : trip.image;
  const displayTitle = isUserTrip ? trip.title : trip.destination;
  const displayLocation = isUserTrip
    ? `${trip.destination.name} · ${[trip.destination.region, trip.destination.country]
        .filter(Boolean)
        .join(", ") || "Global"} (${trip.destination.latitude.toFixed(2)}°, ${trip.destination.longitude.toFixed(2)}°)`
    : trip.location;
  const displayDescription = isUserTrip ? trip.notes : trip.description;
  const displayDates = isUserTrip ? trip.datesDisplay : trip.dates;

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(animValue, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(tiltAnim, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(contentAnim, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start(({ finished }) => {
      if (finished) onClose();
    });
  };

  const handleEdit = () => {
    if (onEdit) {
      handleClose();
      setTimeout(() => onEdit(trip), 200);
    }
  };

  const handleDelete = () => {
    if (onDelete) {
      handleClose();
      setTimeout(() => onDelete(trip), 200);
    }
  };

  const handleDuplicate = () => {
    if (onDuplicate) {
      handleClose();
      setTimeout(() => onDuplicate(trip), 200);
    }
  };

  // Dynamic styles
  const panelStyle = {
    width: "100%",
    maxWidth: 540,
    borderRadius: 24,
    overflow: "hidden",
    // Heavy liquid glass shadow with unexpected color tint
    shadowColor: colors.unexpected,
    shadowOpacity: 0.2,
    shadowRadius: 48,
    shadowOffset: { width: 0, height: 24 },
    elevation: 20,
  } as const;

  const closeButtonStyle = {
    position: "absolute",
    top: 16,
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.unexpected,
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.borderHighlight || colors.border,
  } as const;

  // Status badge with gradient background
  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Upcoming":
        return {
          backgroundColor: colors.accent,
          borderColor: colors.accent,
          glowColor: colors.accent,
        };
      case "Ongoing":
        return {
          backgroundColor: colors.warning,
          borderColor: colors.warning,
          glowColor: colors.warning,
        };
      case "Completed":
        return {
          backgroundColor: colors.success,
          borderColor: colors.success,
          glowColor: colors.success,
        };
      default:
        return {
          backgroundColor: colors.accent,
          borderColor: colors.accent,
          glowColor: colors.accent,
        };
    }
  };

  const statusStyle = getStatusStyle(trip.status);
  const statusTextColor = trip.status === "Completed" ? colors.background : colors.background;

  return (
    <Modal
      visible={true}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <Animated.View
        style={[
          styles.backdrop,
          { opacity: animValue },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close trip details"
          onPress={handleClose}
        />
        <Animated.View
          style={[
            panelStyle,
            { backgroundColor: colors.surfaceElevated, maxHeight: panelMaxHeight },
            {
              transform: [
                { scale: animValue.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) },
                // 3D tilt effect on mount
                { perspective: 800 },
                { rotateX: tiltAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
                { rotateY: tiltAnim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
              ],
            },
          ]}
        >
          <Image
            source={displayImage}
            style={[styles.image, { height: imageHeight }]}
            contentFit="cover"
          />
          
          {/* Glassmorphism sheen sweep across image */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.sheen,
              {
                opacity: sheenAnim.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, 0.15, 0],
                }),
                transform: [
                  { translateX: sheenAnim.interpolate({ inputRange: [0, 1], outputRange: [-300, 300] }) },
                ],
              },
            ]}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close trip details"
            onPress={handleClose}
            style={closeButtonStyle}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onHoverIn={() => {}}
            onHoverOut={() => {}}
          >
            <Text style={[styles.closeText, { color: colors.ink }]}>✕</Text>
          </Pressable>
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.body}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              style={{
                opacity: contentAnim,
                transform: [{ translateY: contentAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
              }}
            >
              <View style={styles.topMeta}>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      ...statusStyle,
                      // Gradient-like border for status
                      borderWidth: 1,
                      shadowColor: statusStyle.glowColor,
                      shadowOpacity: 0.4,
                      shadowRadius: 10,
                      shadowOffset: { width: 0, height: 4 },
                      elevation: 4,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: statusTextColor },
                    ]}
                  >
                    {trip.status.toUpperCase()}
                  </Text>
                </View>
                <Text style={[styles.dates, { color: colors.muted }]}>
                  {displayDates}
                </Text>
              </View>
              {isUserTrip && (
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.accent, marginBottom: 6 }}>
                  {getRelativeTimingLabel(trip.startDate, trip.endDate)}
                </Text>
              )}
              <Text style={[styles.title, { color: colors.ink }]}>
                {displayTitle}
              </Text>
              <Text style={[styles.location, { color: colors.muted }]}>
                ⌖ {displayLocation}
              </Text>

              {isUserTrip && (
                <>
                  <View
                    style={[
                      styles.infoRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.infoLabel, { color: colors.muted }]}>Duration</Text>
                    <Text style={[styles.infoValue, { color: colors.ink }]}>
                      {trip.duration}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.infoRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.infoLabel, { color: colors.muted }]}>Budget</Text>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={[styles.infoValue, { color: colors.ink }]}>
                        {formatBudget(trip.budget, trip.currency)} {trip.currency}
                      </Text>
                      {(() => {
                        const days = getInclusiveDayCount(trip.startDate, trip.endDate);
                        const perPerson = Math.round(trip.budget / Math.max(1, trip.travellers));
                        const perDay = Math.round(trip.budget / days);
                        return (
                          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>
                            {formatBudget(perPerson, trip.currency)} / traveller ·{" "}
                            {formatBudget(perDay, trip.currency)} / day
                          </Text>
                        );
                      })()}
                    </View>
                  </View>
                  <View
                    style={[
                      styles.infoRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.infoLabel, { color: colors.muted }]}>Travellers</Text>
                    <Text style={[styles.infoValue, { color: colors.ink }]}>
                      {trip.travellers}
                    </Text>
                  </View>
                  {Boolean(trip.notes) && (
                    <View
                      style={[
                        styles.infoRow,
                        { borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.infoLabel, { color: colors.muted }]}>Notes</Text>
                      <Text style={[styles.infoValue, { color: colors.ink, flex: 1, textAlign: "right", marginLeft: 16 }]}>
                        {trip.notes}
                      </Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.infoRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.infoLabel, { color: colors.muted }]}>Saved</Text>
                    <Text style={[styles.infoValue, { color: colors.muted, fontSize: 12 }]}>
                      {new Date(trip.updatedAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                </>
              )}

              {!isUserTrip && Boolean(displayDescription) && (
                <Text style={[styles.description, { color: colors.ink }]}>
                  {displayDescription}
                </Text>
              )}

              {isUserTrip && (
                <ItineraryPlanner
                  key={trip.id}
                  trip={trip}
                  colors={colors}
                />
              )}

              {isUserTrip ? (
                <View style={styles.actionRow}>
                  {onEdit && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleEdit}
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: colors.accent },
                      ]}
                      hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}
                    >
                      <Text
                        style={[
                          styles.primaryBtnText,
                          { color: colors.background },
                        ]}
                      >
                        Edit Trip
                      </Text>
                    </Pressable>
                  )}
                  {onDuplicate && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Duplicate trip"
                      onPress={handleDuplicate}
                      style={[
                        styles.secondaryBtn,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                      hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
                    >
                      <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
                        Duplicate
                      </Text>
                    </Pressable>
                  )}
                  {onDelete && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleDelete}
                      style={[
                        styles.secondaryBtn,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.unexpected,
                          borderWidth: 1,
                        },
                      ]}
                      hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}
                    >
                      <Text
                        style={[
                          styles.secondaryBtnText,
                          { color: colors.unexpected },
                        ]}
                      >
                        Delete Trip
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : (
                <View style={styles.actionRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleClose}
                    style={[styles.primaryBtn, { backgroundColor: colors.unexpected }]}
                    hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}
                  >
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { color: colors.background },
                      ]}
                    >
                      Close
                    </Text>
                  </Pressable>
                </View>
              )}
            </Animated.View>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "rgba(7, 24, 20, 0.72)",
  },
  image: {
    width: "100%",
  },
  closeText: {
    fontSize: 16,
    fontWeight: "800",
  },
  scrollBody: {
    width: "100%",
    flexShrink: 1,
    minHeight: 0,
  },
  body: {
    padding: 24,
  },
  topMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  statusBadge: {
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 6,
    // Inner highlight for liquid glass
    shadowColor: "#FFFFFF",
    shadowOpacity: 0.1,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: -1 },
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  dates: {
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    marginTop: 8,
  },
  location: {
    fontSize: 14,
    marginTop: 4,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    marginTop: 16,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    marginTop: 16,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
    marginLeft: 16,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 24,
  },
  primaryBtn: {
    flex: 1,
    minWidth: 140,
    borderRadius: 100,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  secondaryBtn: {
    flex: 1,
    minWidth: 140,
    borderRadius: 100,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  // Glassmorphism sheen sweep
  sheen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "100%",
    backgroundColor: "#FFFFFF",
    opacity: 0,
    pointerEvents: "none",
  },
});
