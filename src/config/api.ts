/**
 * Central API configuration for pacific_web.
 * Production uses the live backend, development uses the local Django server.
 * Set NEXT_PUBLIC_AUTH_API_BASE_URL to override either one.
 */
const DEFAULT_API_BASE_URL =
  process.env.NODE_ENV === "production"
    ? "https://pacific-backend-i6jh.onrender.com/api"
    : "http://127.0.0.1:8000/api";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_AUTH_API_BASE_URL ??
  process.env.AUTH_API_BASE_URL ??
  DEFAULT_API_BASE_URL
).replace(/\/+$/, "");

export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, "");

export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}
