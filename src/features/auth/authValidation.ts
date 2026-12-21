import type { ProfileUpdateInput, SignInInput, SignUpInput } from '@/types/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_BIO_LENGTH = 280;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const trimmed = normalizeEmail(email);
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Please enter a password.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  return null;
}

export function validateSignInForm(input: SignInInput): string | null {
  const emailError = validateEmail(input.email);
  if (emailError) return emailError;

  if (!input.password) {
    return 'Please enter your password.';
  }
  return null;
}

export function validateSignUpForm(input: SignUpInput): string | null {
  if (!input.fullName.trim()) {
    return 'Please enter your full name.';
  }
  if (input.fullName.trim().length < 2) {
    return 'Full name must be at least 2 characters.';
  }

  const emailError = validateEmail(input.email);
  if (emailError) return emailError;

  const passwordError = validatePassword(input.password);
  if (passwordError) return passwordError;

  if (input.password !== input.confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

export function validatePasswordUpdateForm(
  password: string,
  confirmPassword: string,
): string | null {
  const passwordError = validatePassword(password);
  if (passwordError) return passwordError;

  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

export function isValidAvatarUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateProfileForm(input: ProfileUpdateInput): string | null {
  if (!input.fullName.trim()) {
    return 'Full name cannot be empty.';
  }
  if (input.bio.trim().length > MAX_BIO_LENGTH) {
    return `Bio must be ${MAX_BIO_LENGTH} characters or fewer.`;
  }
  if (!isValidAvatarUrl(input.avatarUrl)) {
    return 'Avatar URL must start with http:// or https://.';
  }
  return null;
}

export function isEmailNotConfirmedError(error: unknown): boolean {
  const msg = extractErrorMessage(error).toLowerCase();
  return msg.includes('email not confirmed') || msg.includes('email_not_confirmed');
}

export function isSessionInvalidError(error: unknown): boolean {
  const msg = extractErrorMessage(error).toLowerCase();
  return (
    msg.includes('invalid refresh token') ||
    msg.includes('refresh token not found') ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt') ||
    msg.includes('session_not_found') ||
    msg.includes('user from sub claim in jwt does not exist')
  );
}

export function extractErrorMessage(error: unknown): string {
  if (!error) return 'Something went wrong. Please try again.';
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && 'message' in error) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === 'string') return maybeMessage;
  }
  return 'Something went wrong. Please try again.';
}

export function formatAuthError(error: unknown): string {
  const raw = extractErrorMessage(error);
  const lower = raw.toLowerCase();

  if (lower.includes('supabase is not configured')) {
    return 'Supabase authentication is not configured for this environment yet.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    return 'Your email is not verified yet. Please open the verification link sent to your inbox.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (lower.includes('same password') || lower.includes('should be different from the old password')) {
    return 'Please choose a new password that is different from your current one.';
  }
  if (lower.includes('password') && lower.includes('weak')) {
    return 'Please choose a stronger password.';
  }
  if (isSessionInvalidError(error)) {
    return 'Your session has expired. Please sign in again.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('network request failed') ||
    lower.includes('networkerror') ||
    lower.includes('fetch failed')
  ) {
    return 'Network error while connecting to Supabase. Please check your connection and try again.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Too many requests right now. Please wait a moment and try again.';
  }

  return raw || 'Unable to complete authentication request.';
}
