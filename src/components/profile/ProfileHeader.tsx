import { Image } from "expo-image";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getInitials } from "./mockProfile";
import type { ProfilePalette } from "./palette";

type Props = {
  displayName: string;
  email?: string | null;
  homeCity?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  isGuest: boolean;
  isLoading?: boolean;
  colors: ProfilePalette;
  topInset: number;
  isWide: boolean;
  onSignIn?: () => void;
  onCreateAccount?: () => void;
  onEditProfile?: () => void;
};

function Fact({
  icon,
  text,
  colors,
}: {
  icon: SymbolViewProps["name"];
  text: string;
  colors: ProfilePalette;
}) {
  return (
    <View style={styles.fact}>
      <SymbolView name={icon} size={18} tintColor={colors.bandMuted} />
      <Text style={[styles.factText, { color: colors.bandInk }]}>{text}</Text>
    </View>
  );
}

export function ProfileHeader({
  displayName,
  email,
  homeCity,
  bio,
  avatarUrl,
  isGuest,
  isLoading = false,
  colors,
  topInset,
  isWide,
  onSignIn,
  onCreateAccount,
  onEditProfile,
}: Props) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const showAvatarImage = Boolean(avatarUrl && failedAvatarUrl !== avatarUrl);

  return (
    <View
      style={[
        styles.band,
        isWide && styles.bandWide,
        { backgroundColor: colors.band, paddingTop: topInset + (isWide ? 36 : 32) },
      ]}
    >
      <View style={[styles.inner, isWide && styles.innerWide]}>
        <View
          style={[
            styles.avatar,
            isWide && styles.avatarWide,
            { backgroundColor: colors.avatar },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {showAvatarImage ? (
            <Image
              source={{ uri: avatarUrl ?? undefined }}
              contentFit="cover"
              style={[
                styles.avatarImage,
                isWide && styles.avatarImageWide,
              ]}
              onError={() => setFailedAvatarUrl(avatarUrl ?? null)}
            />
          ) : (
            <Text
              style={[
                styles.initials,
                isWide && styles.initialsWide,
                { color: colors.avatarInk },
              ]}
            >
              {isGuest ? "TM" : getInitials(displayName) || "U"}
            </Text>
          )}
        </View>

        <View style={styles.details}>
          <Text
            accessibilityRole="header"
            style={[styles.name, isWide && styles.nameWide, { color: colors.bandInk }]}
          >
            {displayName}
          </Text>

          <View style={styles.facts}>
            {!isGuest && email ? (
              <Fact
                icon={{ ios: "envelope.fill", android: "mail", web: "mail" }}
                text={email}
                colors={colors}
              />
            ) : null}

            <Fact
              icon={{ ios: "mappin.and.ellipse", android: "home_pin", web: "home_pin" }}
              text={
                isGuest
                  ? "Exploring in Guest Mode"
                  : homeCity?.trim() || "Home city not set yet"
              }
              colors={colors}
            />
          </View>

          {!isGuest && bio?.trim() ? (
            <Text style={[styles.bio, { color: colors.bandInk }]}>{bio.trim()}</Text>
          ) : (
            <Text style={[styles.note, { color: colors.bandMuted }]}>
              {isLoading
                ? "Restoring your TripMate session..."
                : isGuest
                  ? "Sign in or create an account to save and customize your TripMate profile."
                  : "Personalize your profile with a short bio and home city."}
            </Text>
          )}

          <View style={styles.actions}>
            {isGuest ? (
              <>
                {onSignIn && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={onSignIn}
                    style={({ pressed }) => [
                      styles.primaryPill,
                      { backgroundColor: colors.avatar },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.primaryPillText, { color: colors.avatarInk }]}>
                      Sign In
                    </Text>
                  </Pressable>
                )}
                {onCreateAccount && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={onCreateAccount}
                    style={({ pressed }) => [
                      styles.secondaryPill,
                      { borderColor: colors.bandMuted },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.secondaryPillText, { color: colors.bandInk }]}>
                      Create Account
                    </Text>
                  </Pressable>
                )}
              </>
            ) : (
              onEditProfile && (
                <Pressable
                  accessibilityRole="button"
                  onPress={onEditProfile}
                  style={({ pressed }) => [
                    styles.secondaryPill,
                    { borderColor: colors.bandMuted },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.secondaryPillText, { color: colors.bandInk }]}>
                    Edit Profile
                  </Text>
                </Pressable>
              )
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    width: "100%",
    paddingHorizontal: 24,
    paddingBottom: 36,
  },
  bandWide: {
    paddingBottom: 32,
  },
  // 1132 = Explore's 1180px page minus its 24px margins, so the left edges line up.
  inner: {
    width: "100%",
    maxWidth: 1132,
    alignSelf: "center",
    gap: 20,
  },
  innerWide: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarWide: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  avatarImageWide: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  initials: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  initialsWide: {
    fontSize: 28,
  },
  details: {
    flexShrink: 1,
  },
  name: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "800",
    letterSpacing: -1.2,
  },
  nameWide: {
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -1.5,
  },
  facts: {
    marginTop: 12,
    gap: 8,
  },
  fact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  factText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    flexShrink: 1,
  },
  bio: {
    marginTop: 14,
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 560,
  },
  note: {
    marginTop: 14,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 560,
  },
  actions: {
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  primaryPill: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryPillText: {
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryPill: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: 100,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryPillText: {
    fontSize: 14,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.78,
  },
});
