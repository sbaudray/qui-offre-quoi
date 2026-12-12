import type { AuthFamilySummaryDto, AuthUserDto } from '@qui-offre-quoi/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  fetchMe,
  logout as logoutRequest,
  requestMagicLink,
  updateProfile,
  verifyMagicLink,
} from './api';

export interface AuthContextValue {
  user: AuthUserDto | null;
  families: AuthFamilySummaryDto[];
  needsProfileSetup: boolean;
  isLoading: boolean;
  requestMagicLink(email: string): Promise<void>;
  verifyToken(token: string): Promise<void>;
  saveDisplayName(displayName: string): Promise<void>;
  signOut(): Promise<void>;
}

interface AuthState {
  user: AuthUserDto;
  families: AuthFamilySummaryDto[];
  needsProfileSetup: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetchMe()
      .then((me) => {
        if (cancelled) {
          return;
        }

        setState(
          me
            ? {
                user: me.user,
                families: me.families,
                needsProfileSetup: me.user.needsProfileSetup,
              }
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setState(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const verifyToken = useCallback(async (token: string) => {
    const result = await verifyMagicLink(token);

    setState({
      user: result.user,
      families: result.families,
      needsProfileSetup: result.needsProfileSetup,
    });
  }, []);

  const saveDisplayName = useCallback(async (displayName: string) => {
    const user = await updateProfile(displayName);

    setState((current) => (current ? { ...current, user, needsProfileSetup: false } : current));
  }, []);

  const requestLink = useCallback((email: string) => requestMagicLink(email), []);

  const signOut = useCallback(async () => {
    await logoutRequest();
    setState(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state?.user ?? null,
      families: state?.families ?? [],
      needsProfileSetup: state?.needsProfileSetup ?? false,
      isLoading,
      requestMagicLink: requestLink,
      verifyToken,
      saveDisplayName,
      signOut,
    }),
    [state, isLoading, requestLink, verifyToken, saveDisplayName, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
