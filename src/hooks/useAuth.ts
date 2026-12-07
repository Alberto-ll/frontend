import { useState, useCallback, useEffect } from 'react';
import type { UserData } from '../types/userData';
import {
  AUTH_SESSION_CHANGED_EVENT,
  clearAuthSession,
  getStoredAuthToken,
  getStoredUserData,
  readStoredAuthSession,
} from '../services/authSession';
import { getMe } from '../services/userService';

type ServerSessionStatus = 'valid' | 'unauthorized' | 'unreachable';

// Deduplica la confirmación contra /users/me: múltiples instancias de useAuth
// (nav, layout, ProtectedRoute, páginas) comparten una sola request por token.
let inflightValidation: { token: string; promise: Promise<ServerSessionStatus> } | null = null;

function confirmSessionWithServer(token: string): Promise<ServerSessionStatus> {
  if (inflightValidation && inflightValidation.token === token) {
    return inflightValidation.promise;
  }

  const entry: { token: string; promise: Promise<ServerSessionStatus> } = {
    token,
    promise: Promise.resolve('unreachable'),
  };

  entry.promise = getMe()
    .then<ServerSessionStatus>(() => 'valid')
    .catch<ServerSessionStatus>((error: unknown) => {
      const err = error as { _status?: number; status?: number; message?: unknown } | undefined;
      const status = err?._status ?? err?.status;
      const message = typeof err?.message === 'string' ? err.message : '';

      if (status === 401) return 'unauthorized';
      // Backend desactualizado: 403 para token inválido/expirado.
      if (status === 403 && (message === 'Invalid token' || message === 'Invalid or expired token')) {
        return 'unauthorized';
      }

      // Error de red / servidor: no desloguear por problemas de conectividad.
      return 'unreachable';
    })
    .finally(() => {
      if (inflightValidation === entry) inflightValidation = null;
    });

  inflightValidation = entry;
  return entry.promise;
}

export function useAuth() {
  const [userData, setUserData] = useState<UserData | undefined>(undefined);
  const [token, setToken] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    setIsLoading(true);
    const session = readStoredAuthSession();

    if (!session) {
      setUserData(undefined);
      setToken(undefined);
      setIsLoading(false);
      return;
    }

    // getStoredUserData valida `exp` localmente y limpia la sesión si expiró.
    const localUser = getStoredUserData();
    const localToken = getStoredAuthToken();

    if (!localUser || !localToken) {
      // Había una sesión guardada pero el token expiró o es ilegible: limpiar y
      // mandar al login sin llegar a renderizar vistas protegidas (criterio 1).
      clearAuthSession();
      setUserData(undefined);
      setToken(undefined);
      setIsLoading(false);
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return;
    }

    // Token localmente válido: mostrar la sesión mientras se confirma con el backend.
    setUserData(localUser);
    setToken(localToken);

    try {
      const status = await confirmSessionWithServer(localToken);

      // La sesión pudo cambiar (logout/login) mientras esperábamos la respuesta.
      if (getStoredAuthToken() !== localToken) return;

      if (status === 'unauthorized') {
        // Token revocado (usuario baneado, cambio de contraseña) o inválido.
        clearAuthSession();
        setUserData(undefined);
        setToken(undefined);
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return;
      }

      // 'valid' o 'unreachable' → la sesión se mantiene.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();

    const handleAuthChange = () => {
      checkAuth();
    };

    // 'storage' cubre cambios desde otras pestañas; 'auth-changed' cubre
    // login/logout dentro de la misma pestaña (donde 'storage' no se dispara).
    window.addEventListener('storage', handleAuthChange);
    window.addEventListener(AUTH_SESSION_CHANGED_EVENT, handleAuthChange);
    return () => {
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, handleAuthChange);
    };
  }, [checkAuth]);

  const hasRole = useCallback((roles: string[]): boolean => {
    if (!userData || !userData.category) return false;
    return roles.includes(userData.category);
  }, [userData]);

  const logout = useCallback(() => {
    // clearAuthSession emite 'auth-changed' para que el nav se actualice sin recargar.
    clearAuthSession();
  }, []);

  const isAuthenticated = !!token;

  return { userData, token, isLoading, checkAuth, hasRole, isAuthenticated, logout };
}
