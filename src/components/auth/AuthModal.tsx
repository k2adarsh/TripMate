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

import type { ProfilePalette } from '@/components/profile/palette';
import { useAuth } from '@/features/auth/useAuth';
import { validatePasswordUpdateForm } from '@/features/auth/authValidation';
import type { AuthMode } from '@/types/auth';

type Props = {
  visible: boolean;
  initialMode: AuthMode;
  colors: ProfilePalette;
  isDark: boolean;
  onClose: () => void;
};

const TITLES: Record<AuthMode, string> = {
  login: 'Welcome back',
  signup: 'Create account',
  'forgot-password': 'Reset password',
  'update-password': 'Set new password',
};

const SUBTITLES: Record<AuthMode, string> = {
  login: 'Sign in with your TripMate email and password.',
  signup: 'Save your profile and keep your preferences synced across sessions.',
  'forgot-password': 'Enter your email to receive a password recovery link.',
  'update-password': 'Choose a new password for your TripMate account.',
};

export function AuthModal(props: Props) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (props.initialMode !== 'update-password') props.onClose();
      }}
    >
      {props.visible ? (
        <AuthModalContent key={props.initialMode} {...props} />
      ) : null}
    </Modal>
  );
}

function AuthModalContent({
  initialMode,
  colors,
  isDark,
  onClose,
}: Props) {
  const {
    isConfigured,
    busyAction,
    pendingVerificationEmail,
    notice,
    error,
    signIn,
    signUp,
    resendVerification,
    requestPasswordReset,
    updatePassword,
    clearFeedback,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isBusy = busyAction !== null;
  const activeError = localError ?? error;

  const switchMode = (next: AuthMode) => {
    if (isBusy) return;
    setMode(next);
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
    clearFeedback();
  };

  const handleSubmit = async () => {
    if (isBusy) return;
    setLocalError(null);

    if (mode === 'login') {
      const result = await signIn({ email, password });
      if (result.ok) {
        onClose();
      }
      return;
    }

    if (mode === 'signup') {
      const result = await signUp({
        fullName,
        email,
        password,
        confirmPassword,
      });
      if (result.ok && !result.requiresEmailVerification) {
        onClose();
      }
      return;
    }

    if (mode === 'forgot-password') {
      await requestPasswordReset(email);
      return;
    }

    if (mode === 'update-password') {
      const err = validatePasswordUpdateForm(password, confirmPassword);
      if (err) {
        setLocalError(err);
        return;
      }
      const result = await updatePassword(password);
      if (result.ok) {
        onClose();
      }
    }
  };

  const handleResend = async () => {
    const targetEmail = pendingVerificationEmail || email;
    if (!targetEmail || isBusy) return;
    setLocalError(null);
    await resendVerification(targetEmail);
  };

  const dangerBg = isDark ? '#3B1B1B' : '#FEE2E2';
  const dangerText = isDark ? '#FCA5A5' : '#991B1B';
  const inputBg = isDark ? colors.background : '#F7F8F5';
  const borderColor = colors.track;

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
              {
                backgroundColor: colors.surface,
                borderColor: colors.track,
              },
            ]}
          >
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.ink }]}>
                  {TITLES[mode]}
                </Text>
                <Text style={[styles.subtitle, { color: colors.muted }]}>
                  {SUBTITLES[mode]}
                </Text>
              </View>

              {mode !== 'update-password' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close authentication modal"
                  disabled={isBusy}
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    { backgroundColor: colors.pale },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.closeLabel, { color: colors.ink }]}>
                    ×
                  </Text>
                </Pressable>
              )}
            </View>

            {!isConfigured && (
              <View style={[styles.banner, { backgroundColor: colors.pale }]}>
                <Text style={[styles.bannerText, { color: colors.ink }]}>
                  Supabase is not configured in this build. Set{' '}
                  EXPO_PUBLIC_SUPABASE_URL and
                  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your local .env file
                  to enable accounts.
                </Text>
              </View>
            )}

            {activeError && (
              <View
                accessibilityLiveRegion="polite"
                style={[styles.banner, { backgroundColor: dangerBg }]}
              >
                <Text style={[styles.bannerText, { color: dangerText }]}>
                  {activeError}
                </Text>
              </View>
            )}

            {notice && !activeError && (
              <View
                accessibilityLiveRegion="polite"
                style={[styles.banner, { backgroundColor: colors.pale }]}
              >
                <Text style={[styles.bannerText, { color: colors.ink }]}>
                  {notice}
                </Text>
              </View>
            )}

            {pendingVerificationEmail &&
              (mode === 'login' || mode === 'signup') && (
                <Pressable
                  accessibilityRole="button"
                  disabled={isBusy}
                  onPress={() => void handleResend()}
                  style={({ pressed }) => [
                    styles.linkRow,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.linkText, { color: colors.accent }]}>
                    {busyAction === 'resend-verification'
                      ? 'Sending verification email...'
                      : `Resend verification email to ${pendingVerificationEmail}`}
                  </Text>
                </Pressable>
              )}

            {mode === 'signup' && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.ink }]}>
                  Full name
                </Text>
                <TextInput
                  accessibilityLabel="Full name"
                  placeholder="e.g. Sameer Sahu"
                  placeholderTextColor={colors.muted}
                  value={fullName}
                  onChangeText={setFullName}
                  editable={!isBusy}
                  autoCapitalize="words"
                  style={[
                    styles.input,
                    {
                      backgroundColor: inputBg,
                      borderColor,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
            )}

            {(mode === 'login' ||
              mode === 'signup' ||
              mode === 'forgot-password') && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.ink }]}>
                  Email address
                </Text>
                <TextInput
                  accessibilityLabel="Email address"
                  placeholder="you@example.com"
                  placeholderTextColor={colors.muted}
                  value={email}
                  onChangeText={setEmail}
                  editable={!isBusy}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    {
                      backgroundColor: inputBg,
                      borderColor,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
            )}

            {(mode === 'login' ||
              mode === 'signup' ||
              mode === 'update-password') && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.ink }]}>
                  {mode === 'update-password' ? 'New password' : 'Password'}
                </Text>
                <View
                  style={[
                    styles.passwordWrap,
                    { backgroundColor: inputBg, borderColor },
                  ]}
                >
                  <TextInput
                    accessibilityLabel={
                      mode === 'update-password' ? 'New password' : 'Password'
                    }
                    placeholder="At least 6 characters"
                    placeholderTextColor={colors.muted}
                    value={password}
                    onChangeText={setPassword}
                    editable={!isBusy}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[styles.passwordInput, { color: colors.ink }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeBtn}
                  >
                    <Text style={[styles.eyeText, { color: colors.accent }]}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {(mode === 'signup' || mode === 'update-password') && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.ink }]}>
                  Confirm password
                </Text>
                <View
                  style={[
                    styles.passwordWrap,
                    { backgroundColor: inputBg, borderColor },
                  ]}
                >
                  <TextInput
                    accessibilityLabel="Confirm password"
                    placeholder="Re-enter your password"
                    placeholderTextColor={colors.muted}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    editable={!isBusy}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[styles.passwordInput, { color: colors.ink }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    style={styles.eyeBtn}
                  >
                    <Text style={[styles.eyeText, { color: colors.accent }]}>
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {mode === 'login' && (
              <Pressable
                accessibilityRole="button"
                disabled={isBusy}
                onPress={() => switchMode('forgot-password')}
                style={({ pressed }) => [
                  styles.forgotBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.linkText, { color: colors.accent }]}>
                  Forgot password?
                </Text>
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={isBusy || !isConfigured}
              onPress={() => void handleSubmit()}
              style={({ pressed }) => [
                styles.submitBtn,
                { backgroundColor: colors.accent },
                (isBusy || !isConfigured) && styles.disabledBtn,
                pressed && !isBusy && styles.pressed,
              ]}
            >
              {isBusy ? (
                <ActivityIndicator size="small" color={colors.onAccent} />
              ) : (
                <Text style={[styles.submitLabel, { color: colors.onAccent }]}>
                  {mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : mode === 'forgot-password'
                        ? 'Send Reset Link'
                        : 'Update Password'}
                </Text>
              )}
            </Pressable>

            {mode !== 'update-password' && (
              <View style={styles.footerLinks}>
                {mode === 'login' ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isBusy}
                    onPress={() => switchMode('signup')}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <Text style={[styles.footerText, { color: colors.muted }]}>
                      New to TripMate?{' '}
                      <Text style={{ color: colors.accent, fontWeight: '700' }}>
                        Create Account
                      </Text>
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isBusy}
                    onPress={() => switchMode('login')}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <Text style={[styles.footerText, { color: colors.muted }]}>
                      Already have an account?{' '}
                      <Text style={{ color: colors.accent, fontWeight: '700' }}>
                        Sign In
                      </Text>
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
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
    maxWidth: 460,
    alignSelf: 'center',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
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
  linkRow: {
    marginBottom: 14,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginBottom: 14,
    paddingVertical: 4,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '700',
  },
  field: {
    marginBottom: 11,
    gap: 5,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 15,
  },
  passwordWrap: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 15,
  },
  eyeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  eyeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  submitBtn: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
  footerLinks: {
    marginTop: 18,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
  },
});
