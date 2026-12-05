import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AuthContext, type AuthContextValue } from '@/context/authContext';
import { AUTH_UNAUTHORIZED_EVENT } from '@/constants/events';
import type { AuthUser, PendingSignup } from '@/types';
import { storage } from '@/utils/storage';
import { onboardingService } from '@/services/onboardingService';

const getInitialToken = () => {
  const t = storage.getToken();
  const u = storage.getUser();
  if (t && (!u || !u.id)) {
    storage.setToken(null);
    storage.setUser(null);
    storage.setPending(null);
    return null;
  }
  return t;
};

const getInitialUser = () => {
  const t = storage.getToken();
  const u = storage.getUser();
  if (t && (!u || !u.id)) {
    storage.setToken(null);
    storage.setUser(null);
    storage.setPending(null);
    return null;
  }
  return u;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(getInitialToken);
  const [user, setUser] = useState(getInitialUser);
  const [pendingSignup, setPending] = useState(() => storage.getPending());
  const fetchedUserIdRef = useRef<string | null>(null);

  const setPendingSignup = useCallback((pending: PendingSignup) => {
    storage.setPending(pending);
    setPending(pending);
  }, []);

  const loginSuccess = useCallback((newToken: string, newUser: AuthUser) => {
    storage.setToken(newToken);
    storage.setUser(newUser);
    storage.setPending(null);
    fetchedUserIdRef.current = null;
    setToken(newToken);
    setUser(newUser);
    setPending(null);
  }, []);

  const updateUser = useCallback((updatedFields: Partial<AuthUser>) => {
    setUser((currentUser) => {
      if (!currentUser) return null;
      const updatedUser: AuthUser = { ...currentUser, ...updatedFields };
      storage.setUser(updatedUser);
      return updatedUser;
    });
  }, []);

  const logout = useCallback(() => {
    fetchedUserIdRef.current = null;
    storage.setToken(null);
    storage.setUser(null);
    storage.setPending(null);
    setToken(null);
    setUser(null);
    setPending(null);
  }, []);

  // Single-owner user profile sync: AuthProvider syncs user profile from backend once per session
  const userId = user?.id;
  useEffect(() => {
    if (!userId || !token) return;
    if (fetchedUserIdRef.current === userId) return;

    fetchedUserIdRef.current = userId;
    const controller = new AbortController();

    onboardingService
      .getUserProfile(userId, controller.signal)
      .then((profile) => {
        if (profile) {
          setUser((currentUser) => {
            const updatedUser: AuthUser = {
              id: profile.id || userId,
              email: profile.email || currentUser?.email || '',
              firstName: profile.firstName || currentUser?.firstName || '',
              lastName: profile.lastName || currentUser?.lastName || '',
              dob: profile.dob,
              gender: profile.gender,
              occupation: profile.occupation,
              bio: profile.bio,
              role: profile.role,
              isOnboarded: Boolean(profile.isOnboarded),
              identityVerified: Boolean(profile.identityVerified),
              selfieUrl: profile.selfieUrl,
              idCardUrl: profile.idCardUrl,
            };

            const isDifferent =
              !currentUser ||
              currentUser.isOnboarded !== updatedUser.isOnboarded ||
              currentUser.role !== updatedUser.role ||
              currentUser.identityVerified !== updatedUser.identityVerified ||
              currentUser.firstName !== updatedUser.firstName ||
              currentUser.lastName !== updatedUser.lastName ||
              currentUser.selfieUrl !== updatedUser.selfieUrl ||
              currentUser.idCardUrl !== updatedUser.idCardUrl;

            if (isDifferent) {
              storage.setUser(updatedUser);
              return updatedUser;
            }
            return currentUser;
          });
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        // If session is invalid or user doc doesn't exist, clear session asynchronously
        const status = err?.response?.status;
        if (status === 401 || status === 404 || status === 403) {
          logout();
        }
      });

    return () => {
      controller.abort();
    };
  }, [userId, token, logout]);

  // axios interceptor fires this event on 401 -> log out
  useEffect(() => {
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const isAuthenticated = Boolean(token && user?.id);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isAuthenticated, pendingSignup, setPendingSignup, loginSuccess, updateUser, logout }),
    [user, token, isAuthenticated, pendingSignup, setPendingSignup, loginSuccess, updateUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
