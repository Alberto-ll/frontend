import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router';
import type { UserData } from '../types/userData';
import {
  AUTH_SESSION_CHANGED_EVENT,
  clearAuthSession,
  getStoredAuthToken,
  getStoredUserData,
  readStoredAuthSession,
} from '../services/authSession';

export function useAuth() {
  const [userData, setUserData] = useState<UserData | undefined>(undefined);
  const [token, setToken] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true); 
  const navigate = useNavigate();
    
  const checkAuth = useCallback(() => {
    setIsLoading(true); 
    const session = readStoredAuthSession();

    if (!session) {
      setUserData(undefined);
      setToken(undefined);
      setIsLoading(false);
      return;
    }

    try {
      setUserData(getStoredUserData());
      setToken(getStoredAuthToken());
    } catch (error) {
      console.error('Error decodificando token:', error);
      localStorage.removeItem('user');
      setUserData(undefined);
      setToken(undefined);
      navigate('/login');
    } finally {
      setIsLoading(false);
    }
  }, [navigate]);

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
