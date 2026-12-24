import { API_BASE_URL } from "@/config/api";
const SESSION_KEY_STORAGE = "fieldday:session-key";
export const AUTH_EVENT = "fieldday:auth-change";


export function getClientSessionKey(): string {
  try {
    let key = localStorage.getItem(SESSION_KEY_STORAGE);
    if (!key) {
      key = `fd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(SESSION_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return "";
  }
}

export function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  try {
    const token = localStorage.getItem("access");
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Ignore storage errors.
  }
  const sessionKey = getClientSessionKey();
  if (sessionKey) headers["X-Session-Key"] = sessionKey;
  return headers;
}

export function setAuthTokens(access: string, refresh: string) {
  try {
    localStorage.setItem("access", access);
    localStorage.setItem("refresh", refresh);
    window.dispatchEvent(new Event(AUTH_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

export function clearAuthTokens() {
  try {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    window.dispatchEvent(new Event(AUTH_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number };
    if (typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now() + 30_000;
  } catch {
    return true;
  }
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const refresh = (() => {
    try {
      return localStorage.getItem("refresh");
    } catch {
      return null;
    }
  })();
  if (!refresh) {
    clearAuthTokens();
    return null;
  }

  refreshPromise = fetch(`${API_BASE_URL}/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  })
    .then(async (res) => {
      if (!res.ok) {
        clearAuthTokens();
        return null;
      }
      const data = (await res.json()) as { access?: string; refresh?: string };
      if (typeof data.access !== "string") {
        clearAuthTokens();
        return null;
      }
      setAuthTokens(data.access, typeof data.refresh === "string" ? data.refresh : refresh);
      return data.access;
    })
    .catch(() => null)
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export async function ensureValidAccessToken(): Promise<string | null> {
  const access = (() => {
    try {
      return localStorage.getItem("access");
    } catch {
      return null;
    }
  })();
  if (!access) return null;
  if (!isTokenExpired(access)) return access;
  return refreshAccessToken();
}
