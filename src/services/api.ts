import { clearAuthSession, getStoredAuthToken } from './authSession';

// Cliente HTTP base — centraliza todas las llamadas a la API
// - URL base configurable por entorno (VITE_API_URL)
// - Auth automática (Bearer token desde localStorage)
// - Manejo de errores y 401 automático
// - Soporte para AbortSignal (cancelación de requests)

const BASE_URL = import.meta.env.VITE_API_URL ?? '';

// Lee el token de localStorage y devuelve los headers de auth
function getAuthHeaders(includeContentType: boolean = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getStoredAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// Serializa un objeto de parámetros a query string
function buildQueryParams(params: Record<string, string | number | boolean | undefined | null>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

// Maneja la respuesta HTTP — parsea errores y maneja 401 automáticamente
async function handleResponse(response: Response, suppressLogout: boolean = false): Promise<unknown> {
  if (!response.ok) {
    // Parsear el body del error — lectura única como text para evitar "body already consumed"
    const rawText = await response.text();
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawText);
    } catch {
      body = { message: rawText || `HTTP ${response.status}` };
    }
    // Adjuntar el status code para que los componentes puedan inspeccionarlo
    body._status = response.status;

    if (!suppressLogout) {
      // 401: token ausente, inválido o expirado — limpiar y redirigir al login
      if (response.status === 401) {
        clearAuthSession();
        window.location.href = '/login';
        throw body;
      }

      // Fallback defensivo: backends desactualizados devuelven 403 para tokens
      // inválidos/expirados. Sólo se limpia la sesión si el mensaje es exacto;
      // los 403 de permisos/ownership deben propagarse como error normal.
      const message = typeof body.message === 'string' ? body.message : '';
      if (
        response.status === 403 &&
        (message === 'Invalid token' || message === 'Invalid or expired token')
      ) {
        clearAuthSession();
        window.location.href = '/login';
        throw body;
      }
    }

    throw body;
  }

  // 204 No Content
  if (response.status === 204) return null;

  // Unwrap the standard { data: ... } envelope
  const json = await response.json();
  if (json && typeof json === 'object' && 'data' in json) {
    return json.data;
  }
  return json;
}

// Opciones comunes para los métodos HTTP
interface RequestOptions {
  signal?: AbortSignal;
  suppressLogout?: boolean;
}

// GET con query params opcionales
async function get<T>(
  endpoint: string,
  params?: Record<string, string | number | boolean | undefined | null>,
  options?: RequestOptions
): Promise<T> {
  const url = `${BASE_URL}${endpoint}${params ? buildQueryParams(params) : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders(false), // GET no lleva Content-Type
    signal: options?.signal,
  });
  return handleResponse(response) as Promise<T>;
}

// POST con body JSON
async function post<T>(
  endpoint: string,
  body?: unknown,
  options?: RequestOptions & { auth?: boolean }
): Promise<T> {
  const headers = options?.auth === false
    ? { 'Content-Type': 'application/json' }
    : getAuthHeaders(true);

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: options?.signal,
  });
  return handleResponse(response, options?.suppressLogout) as Promise<T>;
}

// PUT con body JSON
async function put<T>(
  endpoint: string,
  body?: unknown,
  options?: RequestOptions
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'PUT',
    headers: getAuthHeaders(true),
    body: body ? JSON.stringify(body) : undefined,
    signal: options?.signal,
  });
  return handleResponse(response) as Promise<T>;
}

// PATCH con body JSON
async function patch<T>(
  endpoint: string,
  body?: unknown,
  options?: RequestOptions
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'PATCH',
    headers: getAuthHeaders(true),
    body: body ? JSON.stringify(body) : undefined,
    signal: options?.signal,
  });
  return handleResponse(response) as Promise<T>;
}

// DELETE
async function del<T>(
  endpoint: string,
  options?: RequestOptions
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'DELETE',
    headers: getAuthHeaders(false), // DELETE no lleva Content-Type
    signal: options?.signal,
  });
  return handleResponse(response) as Promise<T>;
}

// Upload de FormData (multipart/form-data) — omite Content-Type para que el navegador ponga el boundary
async function upload<T>(
  endpoint: string,
  formData: FormData,
  method: 'POST' | 'PATCH' | 'PUT' = 'POST',
  options?: RequestOptions
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers: getAuthHeaders(false), // Sin Content-Type — el navegador lo setea
    body: formData,
    signal: options?.signal,
  });
  return handleResponse(response) as Promise<T>;
}

// API pública
export const api = {
  get,
  post,
  put,
  patch,
  del,
  upload,
};
