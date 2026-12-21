import { useEffect, useSyncExternalStore } from 'react';

import {
  clearAuthFeedback,
  getAuthSnapshot,
  initializeAuth,
  requestPasswordReset,
  resendVerificationEmail,
  saveUserProfile,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeAuth,
  updateRecoveredPassword,
} from './authStore';

export function useAuth() {
  const snapshot = useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getAuthSnapshot,
  );

  useEffect(() => {
    void initializeAuth();
  }, []);

  return {
    ...snapshot,
    signIn: signInWithEmail,
    signUp: signUpWithEmail,
    resendVerification: resendVerificationEmail,
    requestPasswordReset,
    updatePassword: updateRecoveredPassword,
    saveProfile: saveUserProfile,
    signOut: signOutUser,
    clearFeedback: clearAuthFeedback,
  };
}
