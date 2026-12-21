import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  MAX_BIO_LENGTH,
  validateProfileForm,
} from '@/features/auth/authValidation';
import type { ProfileUpdateInput, UserProfile } from '@/types/auth';

import type { ProfilePalette } from './palette';

type Props = {
  visible: boolean;
  email: string;
  profile: UserProfile | null;
  busy: boolean;
  colors: ProfilePalette;
  isDark: boolean;
  onClose: () => void;
  onSave: (input: ProfileUpdateInput) => Promise<{ ok: boolean; error?: string }>;
};

export function EditProfileModal(props: Props) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!props.busy) props.onClose();
      }}
    >
      {props.visible ? (
        <EditProfileContent key={props.profile?.id ?? 'guest'} {...props} />
      ) : null}
    </Modal>
  );
}

function EditProfileContent({
  email,
  profile,
  busy,
  colors,
  isDark,
  onClose,
  onSave,
}: Props) {
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [homeCity, setHomeCity] = useState(profile?.home_city ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSave = async () => {
    if (busy) return;
    const payload: ProfileUpdateInput = {
      fullName,
      homeCity,
      bio,
      avatarUrl,
    };
    const validationErr = validateProfileForm(payload);
    if (validationErr) {
      setLocalError(validationErr);
      return;
    }

    setLocalError(null);
    const result = await onSave(payload);
    if (result.ok) {
      onClose();
    } else if (result.error) {
      setLocalError(result.error);
    }
  };

  const inputBg = isDark ? colors.background : '#F7F8F5';
  const dangerBg = isDark ? '#3B1B1B' : '#FEE2E2';
  const dangerText = isDark ? '#FCA5A5' : '#991B1B';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
    >
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          keyboardShouldPersistTaps="handled"
        >
          <View
            accessibilityViewIsModal
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.track },
            ]}
          >
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.ink }]}>
                  Edit Profile
                </Text>
                <Text style={[styles.subtitle, { color: colors.muted }]}>
                  {email}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close edit profile"
                disabled={busy}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.closeBtn,
                  { backgroundColor: colors.pale },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.closeLabel, { color: colors.ink }]}>×</Text>
              </Pressable>
            </View>

            {localError && (
              <View
                accessibilityLiveRegion="polite"
                style={[styles.banner, { backgroundColor: dangerBg }]}
              >
                <Text style={[styles.bannerText, { color: dangerText }]}>
                  {localError}
                </Text>
              </View>
            )}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.ink }]}>Full name</Text>
              <TextInput
                accessibilityLabel="Full name"
                placeholder="Your full name"
                placeholderTextColor={colors.muted}
                value={fullName}
                onChangeText={setFullName}
                editable={!busy}
                autoCapitalize="words"
                style={[
                  styles.input,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.track,
                    color: colors.ink,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.ink }]}>Home city</Text>
              <TextInput
                accessibilityLabel="Home city"
                placeholder="e.g. Prayagraj, India"
                placeholderTextColor={colors.muted}
                value={homeCity}
                onChangeText={setHomeCity}
                editable={!busy}
                style={[
                  styles.input,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.track,
                    color: colors.ink,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: colors.ink }]}>Bio</Text>
                <Text style={[styles.counter, { color: colors.muted }]}>
                  {bio.trim().length}/{MAX_BIO_LENGTH}
                </Text>
              </View>
              <TextInput
                accessibilityLabel="Bio"
                placeholder="Tell fellow travellers a little about yourself"
                placeholderTextColor={colors.muted}
                value={bio}
                onChangeText={setBio}
                editable={!busy}
                multiline
                numberOfLines={3}
                style={[
                  styles.input,
                  styles.bioInput,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.track,
                    color: colors.ink,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.ink }]}>
                Avatar URL (optional)
              </Text>
              <TextInput
                accessibilityLabel="Avatar URL"
                placeholder="https://example.com/avatar.png"
                placeholderTextColor={colors.muted}
                value={avatarUrl}
                onChangeText={setAvatarUrl}
                editable={!busy}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={[
                  styles.input,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.track,
                    color: colors.ink,
                  },
                ]}
              />
            </View>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { backgroundColor: colors.pale },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.actionLabel, { color: colors.ink }]}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void handleSave()}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { backgroundColor: colors.accent },
                  busy && styles.disabled,
                  pressed && !busy && styles.pressed,
                ]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color={colors.onAccent} />
                ) : (
                  <Text style={[styles.actionLabel, { color: colors.onAccent }]}>
                    Save Changes
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 29, 27, 0.55)',
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  banner: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  bannerText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  field: {
    marginBottom: 14,
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  counter: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  bioInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  actionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.78,
  },
});
