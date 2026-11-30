import { API_BASE_URL } from '@/config/env';
import { siteOrigin } from '@/config/site-origin';

export function apiBaseUrl() {
  if (typeof window !== 'undefined') return API_BASE_URL;
  const base = process.env.SERVER_API_BASE_URL || API_BASE_URL;
  return new URL(base || '/', siteOrigin).href.replace(/\/$/, '');
}
