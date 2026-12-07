import { jwtDecode } from 'jwt-decode';
import type { UserData } from '../types/userData';

export interface StoredAuthSession {
  token: string;
  user?: Omit<Partial<UserData>, 'category'> & { category?: string | { usertype?: string } };
}

export const AUTH_SESSION_CHANGED_EVENT = 'auth-changed';

// Notifica a los hooks suscriptos (useAuth) que la sesión cambió en localStorage.
export function notifyAuthSessionChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT));
}

export function saveAuthSession(session: StoredAuthSession): void {
  localStorage.setItem('user', JSON.stringify(session));
  notifyAuthSessionChanged();
}

export function clearAuthSession(): void {
  localStorage.removeItem('user');
  notifyAuthSessionChanged();
}

export function readStoredAuthSession(): StoredAuthSession | null {
  const raw = localStorage.getItem('user');
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (typeof parsed.token === 'string' && parsed.token) {
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    if (raw) {
      return { token: raw };
    }
  }

  return null;
}

export function getStoredAuthToken(): string | undefined {
  return readStoredAuthSession()?.token;
}

export function getStoredUserData(): UserData | undefined {
  const session = readStoredAuthSession();
  if (!session) return undefined;

  try {
    const decoded = jwtDecode<UserData>(session.token);

    // Validación local de expiración: evita la ventana "zombie" sin pedir al backend.
    // jwtDecode lanza si el token está malformado (se deja que el interceptor lo maneje).
    if (decoded.exp && decoded.exp < Date.now() / 1000) {
      clearAuthSession();
      return undefined;
    }

    if (session.user) {
      const category = session.user.category;
      return {
        id: session.user.id,
        email: session.user.email ?? '',
        password: '',
        name: session.user.name,
        surname: session.user.surname,
        phoneNumber: session.user.phoneNumber,
        category: typeof category === 'string' ? category : category?.usertype,
        exp: session.user.exp ?? decoded.exp,
      };
    }

    return decoded;
  } catch {
    return undefined;
  }
}
