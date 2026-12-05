/**
 * Credential Loader for Browser
 *
 * `GEMINI-WEB` requires zero build-time credentials by default.
 * Optional Gemini Web cookies (`VITE_GEMINI_WEB_COOKIES`) or runtime-supplied
 * `ANTIGRAVITY` OAuth tokens can still be attached if explicitly needed,
 * without baking OAuth refresh secrets into the static client bundle.
 */

export type AgentClientType = 'GEMINI-WEB' | 'ANTIGRAVITY';

export interface TokenData {
  email: string;
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  project_id?: string;
}

const optionalWebCookies: string = (import.meta.env.VITE_GEMINI_WEB_COOKIES || '').trim();
let runtimeAntigravityCreds: TokenData[] = [];

export function getGeminiWebCookies(): string | undefined {
  return optionalWebCookies || undefined;
}

/**
 * Attach ANTIGRAVITY OAuth credentials at runtime (optional fallback).
 */
export function setAntigravityCredentials(creds: TokenData[]): void {
  runtimeAntigravityCreds = Array.isArray(creds)
    ? creds.filter((item): item is TokenData => Boolean(item && typeof item === 'object' && item.access_token))
    : [];
}

/**
 * GEMINI-CLI has been retired. Kept as an empty array for API compatibility.
 */
export function getGeminiCliCredentials(): TokenData[] {
  return [];
}

/**
 * Get runtime-supplied ANTIGRAVITY credentials (if any).
 */
export function getAntigravityCredentials(): TokenData[] {
  return runtimeAntigravityCreds;
}

/**
 * Check whether the selected client type requires preloaded OAuth tokens.
 */
export function requiresCredentials(clientType: AgentClientType | 'GEMINI-CLI' = 'GEMINI-WEB'): boolean {
  return clientType === 'ANTIGRAVITY';
}

/**
 * Get credentials for a specific client type.
 */
export function getCredentials(clientType: AgentClientType | 'GEMINI-CLI' = 'GEMINI-WEB'): TokenData[] {
  if (clientType === 'ANTIGRAVITY') {
    return getAntigravityCredentials();
  }
  return [];
}

/**
 * Get a random credential for load balancing.
 */
export function getRandomCredential(clientType: AgentClientType | 'GEMINI-CLI' = 'GEMINI-WEB'): TokenData | null {
  const creds = getCredentials(clientType);
  if (creds.length === 0) return null;
  return creds[Math.floor(Math.random() * creds.length)];
}

/**
 * Check if the selected client can initialize cleanly.
 * `GEMINI-WEB` is always available with zero credentials.
 */
export function hasCredentials(clientType: AgentClientType | 'GEMINI-CLI' = 'GEMINI-WEB'): boolean {
  if (clientType === 'GEMINI-WEB') {
    return true;
  }
  return getCredentials(clientType).length > 0;
}
