/**
 * Central API configuration for pacific_web.
 * Update the backend URL here (or set NEXT_PUBLIC_AUTH_API_BASE_URL in .env.local).
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_AUTH_API_BASE_URL ??
  process.env.AUTH_API_BASE_URL ??
  "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");

export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, "");

export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}
