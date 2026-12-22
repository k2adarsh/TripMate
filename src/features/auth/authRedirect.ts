import type { SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import type { Database } from '@/types/database';

export type AuthCallbackOutcome = {
  handled: boolean;
  isRecovery: boolean;
  isVerification: boolean;
  error?: string;
};

/**
 * Builds the redirect URL used in Supabase email verification and password reset emails.
 * On web it matches the current origin + `/profile`; on native it resolves `tripmate://profile`.
 */
export function getAuthRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/profile`;
  }
  return Linking.createURL('/profile');
}

function parseParams(raw: string): URLSearchParams {
  const cleaned = raw.replace(/^[?#]/, '');
  return new URLSearchParams(cleaned);
}

function stripWebAuthParams(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const { pathname, search, hash } = window.location;
  const hasAuthHash =
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    hash.includes('error=');
  const query = parseParams(search);
  const hasAuthQuery =
    query.has('code') || query.has('type') || query.has('error_description');

  if (!hasAuthHash && !hasAuthQuery) return;
  query.delete('code');
  query.delete('type');
  query.delete('error');
  query.delete('error_description');
  const nextSearch = query.toString();
  const nextUrl = nextSearch ? `${pathname}?${nextSearch}` : pathname;
  window.history.replaceState(null, '', nextUrl);
}

/**
 * Processes an auth callback URL (deep link on mobile or browser redirect on web),
 * establishing a Supabase session from either PKCE `?code=...` or `#access_token=...`.
 */
export async function processAuthCallbackUrl(
  client: SupabaseClient<Database>,
  url: string,
): Promise<AuthCallbackOutcome> {
  if (!url) {
    return { handled: false, isRecovery: false, isVerification: false };
  }

  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const hashPart = hashIndex >= 0 ? url.slice(hashIndex + 1) : '';
  const queryPart =
    queryIndex >= 0
      ? url.slice(queryIndex + 1, hashIndex >= 0 ? hashIndex : undefined)
      : '';

  const hashParams = parseParams(hashPart);
  const queryParams = parseParams(queryPart);

  const errorDesc =
    hashParams.get('error_description') ||
    queryParams.get('error_description') ||
    hashParams.get('error') ||
    queryParams.get('error');

  if (errorDesc) {
    stripWebAuthParams();
    return {
      handled: true,
      isRecovery: false,
      isVerification: false,
      error: errorDesc.replaceAll('+', ' '),
    };
  }

  const callbackType =
    hashParams.get('type') || queryParams.get('type') || '';
  const isRecovery = callbackType === 'recovery';
  const isVerification =
    callbackType === 'signup' || callbackType === 'email_change';

  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    stripWebAuthParams();
    if (error) {
      return {
        handled: true,
        isRecovery,
        isVerification,
        error: error.message,
      };
    }
    return { handled: true, isRecovery, isVerification };
  }

  const code = queryParams.get('code');
  if (code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    stripWebAuthParams();
    if (error) {
      return {
        handled: true,
        isRecovery,
        isVerification,
        error: error.message,
      };
    }
    return { handled: true, isRecovery, isVerification };
  }

  if (isRecovery) {
    stripWebAuthParams();
    return { handled: true, isRecovery: true, isVerification: false };
  }

  return { handled: false, isRecovery: false, isVerification: false };
}
