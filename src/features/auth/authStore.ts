import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  AuthActionResult,
  AuthStateSnapshot,
  AuthUserSummary,
  ProfileUpdateInput,
  SignInInput,
  SignUpInput,
  UserProfile,
} from '@/types/auth';

import { getAuthRedirectUrl, processAuthCallbackUrl } from './authRedirect';
import {
  formatAuthError,
  isEmailNotConfirmedError,
  isSessionInvalidError,
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateProfileForm,
  validateSignInForm,
  validateSignUpForm,
} from './authValidation';

type Listener = () => void;

const listeners = new Set<Listener>();
let initialized = false;
let initPromise: Promise<void> | null = null;
let unsubscribeAuth: (() => void) | null = null;
let removeLinkingListener: (() => void) | null = null;
// Capture web recovery intent before Supabase's detectSessionInUrl clears the hash.
let pendingRecovery =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  (window.location.hash.includes('type=recovery') ||
    window.location.search.includes('type=recovery'));

let state: AuthStateSnapshot = {
  isConfigured: isSupabaseConfigured,
  status: isSupabaseConfigured ? 'loading' : 'guest',
  user: null,
  session: null,
  profile: null,
  busyAction: null,
  pendingVerificationEmail: null,
  notice: null,
  error: null,
};

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

function setState(patch: Partial<AuthStateSnapshot>): void {
  state = { ...state, ...patch };
  emitChange();
}

function toUserSummary(user: User): AuthUserSummary {
  return {
    id: user.id,
    email: user.email ?? '',
    emailConfirmedAt: user.email_confirmed_at ?? null,
    createdAt: user.created_at,
  };
}

async function fetchOrProvisionProfile(user: User): Promise<UserProfile | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return data;
  }

  // Fallback if the user existed before the profile trigger was applied.
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : null;
  const metaAvatar =
    typeof user.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url.trim()
      : null;

  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: metaName || null,
        avatar_url: metaAvatar || null,
      },
      { onConflict: 'id' },
    )
    .select('*')
    .single();

  if (insertError) {
    throw insertError;
  }

  return created;
}

async function handleExpiredSession(message?: string): Promise<void> {
  if (supabase) {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Best-effort cleanup of local storage if the session is already invalid.
    }
  }
  setState({
    status: 'guest',
    user: null,
    session: null,
    profile: null,
    pendingVerificationEmail: null,
    error: message ?? 'Your session expired. Please sign in again.',
  });
}

async function applyAuthenticatedSession(
  session: Session,
  options?: { recovery?: boolean; notice?: string | null },
): Promise<void> {
  if (!supabase) return;

  const isRecovery = Boolean(options?.recovery || pendingRecovery);

  let profile: UserProfile | null = null;
  try {
    profile = await fetchOrProvisionProfile(session.user);
  } catch (err) {
    if (isSessionInvalidError(err)) {
      pendingRecovery = false;
      await handleExpiredSession('Your session expired. Please sign in again.');
      return;
    }
    setState({
      status: isRecovery ? 'recovery' : 'authenticated',
      user: toUserSummary(session.user),
      session,
      profile: null,
      pendingVerificationEmail: null,
      notice: options?.notice ?? state.notice,
      error: formatAuthError(err),
    });
    return;
  }

  setState({
    status: isRecovery ? 'recovery' : 'authenticated',
    user: toUserSummary(session.user),
    session,
    profile,
    pendingVerificationEmail: null,
    notice: options?.notice ?? null,
    error: null,
  });
}

async function handleIncomingUrl(url: string | null): Promise<void> {
  if (!supabase || !url) return;
  const outcome = await processAuthCallbackUrl(supabase, url);
  if (!outcome.handled) return;

  if (outcome.error) {
    setState({ error: formatAuthError(outcome.error), notice: null });
    return;
  }

  if (outcome.isRecovery) {
    pendingRecovery = true;
  }

  const { data } = await supabase.auth.getSession();
  if (data.session) {
    await applyAuthenticatedSession(data.session, {
      recovery: outcome.isRecovery || pendingRecovery,
      notice: outcome.isRecovery
        ? 'Enter a new password to complete your recovery.'
        : outcome.isVerification
          ? 'Email verified! Your account is now signed in.'
          : null,
    });
  } else if (outcome.isVerification) {
    setState({
      status: 'guest',
      pendingVerificationEmail: null,
      notice: 'Email verified! You can now sign in with your password.',
      error: null,
    });
  }
}

export function initializeAuth(): Promise<void> {
  if (initialized) {
    return initPromise ?? Promise.resolve();
  }
  initialized = true;

  if (typeof window === 'undefined' && Platform.OS === 'web') {
    return Promise.resolve();
  }

  if (!isSupabaseConfigured || !supabase) {
    setState({
      isConfigured: false,
      status: 'guest',
      user: null,
      session: null,
      profile: null,
    });
    return Promise.resolve();
  }

  const client = supabase;

  initPromise = (async () => {
    const { data: authSub } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        setState({
          status: 'guest',
          user: null,
          session: null,
          profile: null,
        });
        return;
      }

      if (event === 'PASSWORD_RECOVERY') {
        pendingRecovery = true;
        void applyAuthenticatedSession(session, {
          recovery: true,
          notice: 'Set a new password for your TripMate account.',
        });
        return;
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED' ||
        event === 'INITIAL_SESSION'
      ) {
        const keepRecovery = pendingRecovery || state.status === 'recovery';
        void applyAuthenticatedSession(session, { recovery: keepRecovery });
      }
    });
    unsubscribeAuth = () => authSub.subscription.unsubscribe();

    const linkingSub = Linking.addEventListener('url', ({ url }) => {
      void handleIncomingUrl(url);
    });
    removeLinkingListener = () => linkingSub.remove();

    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        await handleIncomingUrl(window.location.href);
      } else {
        const initialUrl = await Linking.getInitialURL();
        await handleIncomingUrl(initialUrl);
      }

      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();

      if (sessionError) {
        if (isSessionInvalidError(sessionError)) {
          await handleExpiredSession();
        } else {
          setState({ status: 'guest', error: formatAuthError(sessionError) });
        }
        return;
      }

      if (!sessionData.session) {
        if (state.status === 'loading') {
          setState({ status: 'guest', user: null, session: null, profile: null });
        }
        return;
      }

      // Verify the restored token is still valid on the server (handles deleted/revoked users).
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError || !userData.user) {
        if (isSessionInvalidError(userError)) {
          await handleExpiredSession();
        } else {
          // If offline, fall back gracefully to the persisted local session.
          await applyAuthenticatedSession(sessionData.session, {
            recovery: state.status === 'recovery',
          });
        }
        return;
      }

      await applyAuthenticatedSession(sessionData.session, {
        recovery: state.status === 'recovery',
      });
    } catch (err) {
      setState({
        status: 'guest',
        error: formatAuthError(err),
      });
    }
  })();

  return initPromise;
}

export function clearAuthFeedback(): void {
  if (state.error || state.notice) {
    setState({ error: null, notice: null });
  }
}

export async function signUpWithEmail(
  input: SignUpInput,
): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  const validationError = validateSignUpForm(input);
  if (validationError) {
    setState({ error: validationError, notice: null });
    return { ok: false, error: validationError };
  }

  if (!isSupabaseConfigured || !supabase) {
    const msg =
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your .env file.';
    setState({ error: msg, notice: null });
    return { ok: false, error: msg };
  }

  const email = normalizeEmail(input.email);
  const fullName = input.fullName.trim();
  setState({ busyAction: 'signup', error: null, notice: null });

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: { full_name: fullName },
      },
    });

    if (error) {
      const msg = formatAuthError(error);
      setState({ busyAction: null, error: msg });
      return { ok: false, error: msg };
    }

    if (data.session) {
      await applyAuthenticatedSession(data.session, {
        notice: 'Welcome to TripMate! Your account is ready.',
      });
      setState({ busyAction: null });
      return { ok: true, message: 'Account created and signed in.' };
    }

    const verifyMessage = `Verification link sent to ${email}. Confirm your email, then sign in.`;
    setState({
      busyAction: null,
      status: 'guest',
      pendingVerificationEmail: email,
      notice: verifyMessage,
      error: null,
    });
    return {
      ok: true,
      requiresEmailVerification: true,
      message: verifyMessage,
    };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({ busyAction: null, error: msg });
    return { ok: false, error: msg };
  }
}

export async function signInWithEmail(
  input: SignInInput,
): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  const validationError = validateSignInForm(input);
  if (validationError) {
    setState({ error: validationError, notice: null });
    return { ok: false, error: validationError };
  }

  if (!isSupabaseConfigured || !supabase) {
    const msg =
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your .env file.';
    setState({ error: msg, notice: null });
    return { ok: false, error: msg };
  }

  const email = normalizeEmail(input.email);
  setState({ busyAction: 'login', error: null, notice: null });

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });

    if (error) {
      const msg = formatAuthError(error);
      const pendingEmail = isEmailNotConfirmedError(error) ? email : null;
      setState({
        busyAction: null,
        pendingVerificationEmail: pendingEmail,
        error: msg,
      });
      return {
        ok: false,
        requiresEmailVerification: Boolean(pendingEmail),
        error: msg,
      };
    }

    if (data.session) {
      await applyAuthenticatedSession(data.session, {
        notice: 'Signed in successfully.',
      });
    }

    setState({ busyAction: null });
    return { ok: true, message: 'Signed in successfully.' };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({ busyAction: null, error: msg });
    return { ok: false, error: msg };
  }
}

export async function resendVerificationEmail(
  rawEmail: string,
): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  const validationError = validateEmail(rawEmail);
  if (validationError) {
    setState({ error: validationError, notice: null });
    return { ok: false, error: validationError };
  }

  if (!isSupabaseConfigured || !supabase) {
    const msg = 'Supabase is not configured in this environment.';
    setState({ error: msg });
    return { ok: false, error: msg };
  }

  const email = normalizeEmail(rawEmail);
  setState({ busyAction: 'resend-verification', error: null, notice: null });

  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: getAuthRedirectUrl() },
    });

    if (error) {
      const msg = formatAuthError(error);
      setState({ busyAction: null, error: msg });
      return { ok: false, error: msg };
    }

    const msg = `Verification email resent to ${email}.`;
    setState({
      busyAction: null,
      pendingVerificationEmail: email,
      notice: msg,
    });
    return { ok: true, message: msg };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({ busyAction: null, error: msg });
    return { ok: false, error: msg };
  }
}

export async function requestPasswordReset(
  rawEmail: string,
): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  const validationError = validateEmail(rawEmail);
  if (validationError) {
    setState({ error: validationError, notice: null });
    return { ok: false, error: validationError };
  }

  if (!isSupabaseConfigured || !supabase) {
    const msg = 'Supabase is not configured in this environment.';
    setState({ error: msg });
    return { ok: false, error: msg };
  }

  const email = normalizeEmail(rawEmail);
  setState({ busyAction: 'forgot-password', error: null, notice: null });

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl(),
    });

    if (error) {
      const msg = formatAuthError(error);
      setState({ busyAction: null, error: msg });
      return { ok: false, error: msg };
    }

    const msg = `If an account exists for ${email}, a password reset link has been sent.`;
    setState({ busyAction: null, notice: msg, error: null });
    return { ok: true, message: msg };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({ busyAction: null, error: msg });
    return { ok: false, error: msg };
  }
}

export async function updateRecoveredPassword(
  password: string,
): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  const validationError = validatePassword(password);
  if (validationError) {
    setState({ error: validationError, notice: null });
    return { ok: false, error: validationError };
  }

  if (!isSupabaseConfigured || !supabase) {
    const msg = 'Supabase is not configured in this environment.';
    setState({ error: msg });
    return { ok: false, error: msg };
  }

  setState({ busyAction: 'update-password', error: null, notice: null });

  try {
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) {
      const msg = formatAuthError(error);
      if (isSessionInvalidError(error)) {
        await handleExpiredSession(msg);
      } else {
        setState({ busyAction: null, error: msg });
      }
      return { ok: false, error: msg };
    }

    pendingRecovery = false;
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session) {
      await applyAuthenticatedSession(sessionData.session, {
        recovery: false,
        notice: 'Password updated! You are signed in.',
      });
    } else if (data.user) {
      setState({
        status: 'authenticated',
        user: toUserSummary(data.user),
        notice: 'Password updated!',
      });
    }

    setState({ busyAction: null });
    return { ok: true, message: 'Password updated successfully.' };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({ busyAction: null, error: msg });
    return { ok: false, error: msg };
  }
}

export async function saveUserProfile(
  input: ProfileUpdateInput,
): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  const validationError = validateProfileForm(input);
  if (validationError) {
    setState({ error: validationError, notice: null });
    return { ok: false, error: validationError };
  }

  if (!isSupabaseConfigured || !supabase || !state.user) {
    const msg = 'Please sign in to save your profile.';
    setState({ error: msg });
    return { ok: false, error: msg };
  }

  setState({ busyAction: 'profile', error: null, notice: null });

  try {
    const payload = {
      full_name: input.fullName.trim(),
      home_city: input.homeCity.trim() || null,
      bio: input.bio.trim() || null,
      avatar_url: input.avatarUrl.trim() || null,
    };

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', state.user.id)
      .select('*')
      .single();

    if (error) {
      if (isSessionInvalidError(error)) {
        await handleExpiredSession();
      }
      const msg = formatAuthError(error);
      setState({ busyAction: null, error: msg });
      return { ok: false, error: msg };
    }

    setState({
      busyAction: null,
      profile: data,
      notice: 'Profile changes saved.',
      error: null,
    });
    return { ok: true, message: 'Profile changes saved.' };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({ busyAction: null, error: msg });
    return { ok: false, error: msg };
  }
}

export async function signOutUser(): Promise<AuthActionResult> {
  if (state.busyAction) {
    return { ok: false, error: 'Please wait for the current request to finish.' };
  }

  pendingRecovery = false;
  setState({ busyAction: 'logout', error: null, notice: null });

  try {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error && !isSessionInvalidError(error)) {
        // Still clear local state even if remote signOut fails offline.
        await supabase.auth.signOut({ scope: 'local' });
      }
    }

    setState({
      busyAction: null,
      status: 'guest',
      user: null,
      session: null,
      profile: null,
      pendingVerificationEmail: null,
      notice: 'Signed out cleanly.',
      error: null,
    });
    return { ok: true, message: 'Signed out cleanly.' };
  } catch (err) {
    const msg = formatAuthError(err);
    setState({
      busyAction: null,
      status: 'guest',
      user: null,
      session: null,
      profile: null,
      error: msg,
    });
    return { ok: false, error: msg };
  }
}

export function subscribeAuth(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAuthSnapshot(): AuthStateSnapshot {
  return state;
}

export function teardownAuthListeners(): void {
  unsubscribeAuth?.();
  unsubscribeAuth = null;
  removeLinkingListener?.();
  removeLinkingListener = null;
  initialized = false;
  initPromise = null;
}
