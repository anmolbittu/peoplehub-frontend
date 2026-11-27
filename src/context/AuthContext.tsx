import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authService } from "../services/authService";
import { clearSelectedCompany } from "./SelectedCompany";
import { logger } from "../services/logger";
import type { AccountScope, LoginResponse, UserSummary } from "../types";

interface AuthContextValue {
  user: UserSummary | null;
  accountScope: AccountScope | null;
  loading: boolean;
  login: (
    username: string,
    password: string,
  ) => Promise<LoginResponse & { accountScope: AccountScope }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const ACCESS_TOKEN_KEY = "peoplehub_token";
const REFRESH_TOKEN_KEY = "peoplehub_refresh_token";
const USER_KEY = "peoplehub_user";
const MUST_CHANGE_KEY = "peoplehub_must_change";

function readCachedUser(): UserSummary | null {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
  } catch {
    return null;
  }
}

/** Global authentication state for the React application. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(readCachedUser);
  const [accountScope, setAccountScope] = useState<AccountScope | null>(null);
  const [loading, setLoading] = useState(true);

  const clearLocalSession = useCallback(() => {
    clearSelectedCompany();
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(MUST_CHANGE_KEY);
    setUser(null);
    setAccountScope(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem(ACCESS_TOKEN_KEY)) {
      clearLocalSession();
      setLoading(false);
      return;
    }

    try {
      const [currentUser, verifiedScope] = await Promise.all([
        authService.me(),
        authService.accountScope(),
      ]);
      // A selected company is a Super Admin UI preference only.
      // Never carry it into an ordinary company user's session.
      if (!verifiedScope.platformAdmin) clearSelectedCompany();
      setAccountScope(verifiedScope);
      setUser(currentUser);
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    } catch (error) {
      logger.warn("AUTH", "Unable to restore current user", {
        error: String(error),
      });
      clearLocalSession();
    } finally {
      setLoading(false);
    }
  }, [clearLocalSession]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      logger.warn(
        "AUTH",
        "Session expired or refresh token is no longer valid",
      );
      clearLocalSession();
    };

    window.addEventListener("peoplehub:unauthorized", handleUnauthorized);

    return () => {
      window.removeEventListener("peoplehub:unauthorized", handleUnauthorized);
    };
  }, [clearLocalSession]);

  const login = useCallback(
    async (username: string, password: string) => {
      clearSelectedCompany();
      const result = await authService.login(username, password);

      localStorage.setItem(ACCESS_TOKEN_KEY, result.accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken);
      localStorage.setItem(USER_KEY, JSON.stringify(result.user));
      localStorage.setItem(MUST_CHANGE_KEY, String(result.mustChangePassword));

      // The backend distinguishes SUPER ADMIN from regular company roles using
      // saas_platform_admins; role=EMPLOYEE alone is not a reliable indicator.
      let verifiedScope: AccountScope;
      try {
        verifiedScope = await authService.accountScope();
      } catch (error) {
        // Never keep a session when its authorization scope cannot be verified.
        clearLocalSession();
        throw error;
      }

      setAccountScope(verifiedScope);
      setUser(result.user);

      logger.info("AUTH", "Login successful", {
        userId: result.user.id,
        role: result.user.role,
      });

      return { ...result, accountScope: verifiedScope };
    },
    [clearLocalSession],
  );

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

    try {
      // Revoke the server-side access + refresh session first.
      if (localStorage.getItem(ACCESS_TOKEN_KEY)) {
        await authService.logout(refreshToken);
      }

      logger.info("AUTH", "Server logout completed");
    } catch (error) {
      // Local credentials are still removed if the server cannot be reached.
      logger.warn(
        "AUTH",
        "Server logout failed; local session will still be cleared",
        {
          error: String(error),
        },
      );
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accountScope,
      loading,
      login,
      logout,
      refreshUser,
    }),
    [user, accountScope, loading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }

  return context;
}
