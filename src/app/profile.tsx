import { useRef, useState, useSyncExternalStore } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthModal } from "@/components/auth/AuthModal";
import { SignOutConfirmModal } from "@/components/auth/SignOutConfirmModal";
import { AppearanceToggle } from "@/components/profile/AppearanceToggle";
import { EditProfileModal } from "@/components/profile/EditProfileModal";
import { profilePalette } from "@/components/profile/palette";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { ProfileRow } from "@/components/profile/ProfileRow";
import { ProfileSection } from "@/components/profile/ProfileSection";
import { useThemeMode } from "@/context/theme-mode";
import { useAuth } from "@/features/auth/useAuth";
import type { AuthMode } from "@/types/auth";

type Note = "about" | "help";

// Same hydration guard as the Explore screen: on web the first render happens on
// the server, which can't know the visitor's colour mode.
const subscribe = () => () => {};
const onClient = () => true;
const onServer = () => false;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colorMode } = useThemeMode();
  const isDark = colorMode === "dark";
  const colors = profilePalette[colorMode];
  const hydrated = useSyncExternalStore(subscribe, onClient, onServer);

  const auth = useAuth();
  const [openNote, setOpenNote] = useState<Note | null>(null);
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>("login");
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [signOutVisible, setSignOutVisible] = useState(false);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const columnY = useRef(0);
  const settingsY = useRef(0);
  const isWide = width >= 760;
  // From laptop width the two groups sit side by side, like Explore's card grid.
  const twoColumns = width >= 1024;

  const effectiveAuthModalVisible =
    authModalVisible || auth.status === "recovery";
  const effectiveAuthModalMode: AuthMode =
    auth.status === "recovery" ? "update-password" : authModalMode;

  const openAuthModal = (mode: AuthMode) => {
    auth.clearFeedback();
    setAuthModalMode(mode);
    setAuthModalVisible(true);
  };

  const toggleNote = (note: Note) =>
    setOpenNote((current) => (current === note ? null : note));

  const scrollToSettings = () =>
    scrollRef.current?.scrollTo({
      y: Math.max(0, columnY.current + settingsY.current - 16),
      animated: true,
    });

  if (!hydrated) {
    return <View style={[styles.screen, { backgroundColor: colors.background }]} />;
  }

  const isAuthenticated =
    auth.status === "authenticated" || auth.status === "recovery";
  const isGuest = !isAuthenticated;

  const displayName = isAuthenticated
    ? auth.profile?.full_name?.trim() ||
      auth.user?.email.split("@")[0] ||
      "TripMate Traveller"
    : "Guest Explorer";

  const statusBannerText = auth.error || auth.notice;
  const statusBannerIsError = Boolean(auth.error);
  const dangerBg = isDark ? "#3B1B1B" : "#FEE2E2";
  const dangerText = isDark ? "#FCA5A5" : "#991B1B";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: insets.bottom + 112 }}
      >
        <ProfileHeader
          displayName={displayName}
          email={auth.user?.email}
          homeCity={auth.profile?.home_city}
          bio={auth.profile?.bio}
          avatarUrl={auth.profile?.avatar_url}
          isGuest={isGuest}
          isLoading={auth.status === "loading"}
          colors={colors}
          topInset={Platform.OS === "web" ? 0 : insets.top}
          isWide={isWide}
          onSignIn={() => openAuthModal("login")}
          onCreateAccount={() => openAuthModal("signup")}
          onEditProfile={() => {
            auth.clearFeedback();
            setEditProfileVisible(true);
          }}
        />

        {!auth.isConfigured && (
          <View style={styles.bannerWrap}>
            <View style={[styles.statusBanner, { backgroundColor: colors.surface, borderColor: colors.track }]}>
              <Text style={[styles.statusTitle, { color: colors.ink }]}>
                Guest Mode (Supabase not configured)
              </Text>
              <Text style={[styles.statusBody, { color: colors.muted }]}>
                TripMate runs smoothly without backend keys. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env to enable sign in and profile sync.
              </Text>
            </View>
          </View>
        )}

        {statusBannerText && !authModalVisible && !editProfileVisible && (
          <View style={styles.bannerWrap}>
            <View
              accessibilityLiveRegion="polite"
              style={[
                styles.statusBanner,
                {
                  backgroundColor: statusBannerIsError ? dangerBg : colors.pale,
                  borderColor: statusBannerIsError ? dangerText : colors.track,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusBody,
                  { color: statusBannerIsError ? dangerText : colors.ink, flex: 1 },
                ]}
              >
                {statusBannerText}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification"
                onPress={auth.clearFeedback}
                hitSlop={8}
              >
                <Text
                  style={[
                    styles.dismissText,
                    { color: statusBannerIsError ? dangerText : colors.accent },
                  ]}
                >
                  Dismiss
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        <View
          style={[styles.column, twoColumns && styles.columnWide]}
          onLayout={(event) => {
            columnY.current = event.nativeEvent.layout.y;
          }}
        >
          <ProfileSection
            title="Account"
            colors={colors}
            style={twoColumns && styles.half}
          >
            {isAuthenticated ? (
              <>
                <ProfileRow
                  icon={{ ios: "person.crop.circle.fill", android: "person", web: "person" }}
                  title="Edit Profile"
                  description="Update your name, home city, bio, and avatar"
                  onPress={() => {
                    auth.clearFeedback();
                    setEditProfileVisible(true);
                  }}
                  colors={colors}
                />
                <ProfileRow
                  icon={{ ios: "rectangle.portrait.and.arrow.right", android: "logout", web: "logout" }}
                  title="Log Out"
                  description={`Signed in as ${auth.user?.email ?? ""}`}
                  onPress={() => setSignOutVisible(true)}
                  colors={colors}
                />
              </>
            ) : (
              <>
                <ProfileRow
                  icon={{ ios: "person.fill.checkmark", android: "login", web: "login" }}
                  title="Sign In"
                  description="Access your TripMate account and saved profile"
                  onPress={() => openAuthModal("login")}
                  colors={colors}
                />
                <ProfileRow
                  icon={{ ios: "person.badge.plus", android: "person_add", web: "person_add" }}
                  title="Create Account"
                  description="Register with your email to personalize TripMate"
                  onPress={() => openAuthModal("signup")}
                  colors={colors}
                />
              </>
            )}

            <ProfileRow
              icon={{ ios: "map.fill", android: "map", web: "map" }}
              title="My Trips"
              description="Your planned and past trips"
              href="/trips"
              colors={colors}
            />
            <ProfileRow
              icon={{ ios: "bookmark.fill", android: "bookmark", web: "bookmark" }}
              title="Saved Places"
              description="Places you bookmark while exploring"
              href="/saved"
              colors={colors}
            />
            <ProfileRow
              icon={{ ios: "gearshape.fill", android: "settings", web: "settings" }}
              title="Settings"
              description="Notifications, appearance and help"
              onPress={scrollToSettings}
              colors={colors}
            />
            <ProfileRow
              icon={{ ios: "info.circle.fill", android: "info", web: "info" }}
              title="About TripMate"
              description="What TripMate is and who builds it"
              onPress={() => toggleNote("about")}
              note="TripMate connects open travel discovery data with Supabase-powered accounts so travellers can plan with confidence."
              expanded={openNote === "about"}
              colors={colors}
            />
          </ProfileSection>

          <ProfileSection
            title="Settings"
            colors={colors}
            style={twoColumns && styles.half}
            onLayout={(event) => {
              settingsY.current = event.nativeEvent.layout.y;
            }}
          >
            <ProfileRow
              icon={{ ios: "bell.fill", android: "notifications", web: "notifications" }}
              title="Notifications"
              description="Trip reminders arrive in a later version"
              colors={colors}
              control={
                <Switch
                  value={false}
                  disabled
                  accessibilityLabel="Notifications, not available yet"
                  trackColor={{ false: colors.track, true: colors.accent }}
                  thumbColor={colors.surface}
                  style={styles.disabledSwitch}
                />
              }
            />
            <ProfileRow
              icon={{
                ios: "circle.lefthalf.filled",
                android: "contrast",
                web: "contrast",
              }}
              title="Appearance"
              description="Light or dark, across the app"
              colors={colors}
              control={<AppearanceToggle colors={colors} />}
            />
            <ProfileRow
              icon={{
                ios: "questionmark.circle.fill",
                android: "help",
                web: "help",
              }}
              title="Help and Support"
              description="Guides and a way to reach the team"
              onPress={() => toggleNote("help")}
              note="Need help with your account? Use Forgot Password on the Sign In screen to reset credentials anytime."
              expanded={openNote === "help"}
              colors={colors}
            />
          </ProfileSection>
        </View>
      </ScrollView>

      <AuthModal
        visible={effectiveAuthModalVisible}
        initialMode={effectiveAuthModalMode}
        colors={colors}
        isDark={isDark}
        onClose={() => setAuthModalVisible(false)}
      />

      <EditProfileModal
        visible={editProfileVisible}
        email={auth.user?.email ?? ""}
        profile={auth.profile}
        busy={auth.busyAction === "profile"}
        colors={colors}
        isDark={isDark}
        onClose={() => setEditProfileVisible(false)}
        onSave={auth.saveProfile}
      />

      <SignOutConfirmModal
        visible={signOutVisible}
        busy={auth.busyAction === "logout"}
        colors={colors}
        isDark={isDark}
        onCancel={() => setSignOutVisible(false)}
        onConfirm={async () => {
          const result = await auth.signOut();
          if (result.ok) {
            setSignOutVisible(false);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bannerWrap: {
    width: "100%",
    maxWidth: 1180,
    alignSelf: "center",
    paddingHorizontal: 24,
    marginTop: 20,
  },
  statusBanner: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: "800",
    width: "100%",
  },
  statusBody: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  dismissText: {
    fontSize: 13,
    fontWeight: "800",
  },
  // Same page width and margins as the Explore screen.
  column: {
    width: "100%",
    maxWidth: 1180,
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  columnWide: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 32,
  },
  half: {
    flex: 1,
  },
  disabledSwitch: {
    opacity: 0.75,
  },
});
