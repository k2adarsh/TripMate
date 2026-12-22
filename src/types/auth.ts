import type { Session } from '@supabase/supabase-js';

import type { Tables } from '@/types/database';

export type AuthStatus = 'loading' | 'authenticated' | 'guest' | 'recovery';

export type AuthMode =
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'update-password';

export type AuthBusyAction =
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'update-password'
  | 'resend-verification'
  | 'profile'
  | 'logout'
  | null;

export type UserProfile = Tables<'profiles'>;

export type AuthUserSummary = {
  id: string;
  email: string;
  emailConfirmedAt: string | null;
  createdAt: string;
};

export type SignUpInput = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type ProfileUpdateInput = {
  fullName: string;
  homeCity: string;
  bio: string;
  avatarUrl: string;
};

export type AuthActionResult = {
  ok: boolean;
  message?: string;
  error?: string;
  requiresEmailVerification?: boolean;
};

export type AuthStateSnapshot = {
  isConfigured: boolean;
  status: AuthStatus;
  user: AuthUserSummary | null;
  session: Session | null;
  profile: UserProfile | null;
  busyAction: AuthBusyAction;
  pendingVerificationEmail: string | null;
  notice: string | null;
  error: string | null;
};
