const DEFAULT_RENDER_BACKEND = 'https://microservices-assignment.onrender.com';
const rawBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
const isVercelHost =
  typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname);

export const API_BASE_URL = (rawBase || (isVercelHost ? DEFAULT_RENDER_BACKEND : '')).replace(
  /\/+$/,
  ''
);

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}
