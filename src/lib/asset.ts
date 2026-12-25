/** Local static assets served from public/static/image/ (with optional NEXT_PUBLIC_BASE_PATH). */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) =>
  path.startsWith("http://") || path.startsWith("https://")
    ? path
    : `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
export const staticImage = (filename: string) => asset(`/static/image/${filename}`);
