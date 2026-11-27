/**
 * Credential Loader for Browser
 *
 * Loads OAuth credentials from Vite environment variables (`VITE_*`)
 * at build time and provides them for use with the Agent.
 */

export interface TokenData {
  email: string;
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  project_id?: string;
}

function parseCredentialsEnv(raw: string | undefined, label: string): TokenData[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn(`[Credentials] ${label} is not a JSON array`);
      return [];
    }
    return parsed.filter((item): item is TokenData => Boolean(item && typeof item === 'object' && item.access_token));
  } catch (error) {
    console.error(`[Credentials] Failed to parse ${label}:`, error);
    return [];
  }
}

const geminiCliCreds: TokenData[] = parseCredentialsEnv(
  import.meta.env.VITE_GEMINI_CLI_CREDENTIALS,
  'VITE_GEMINI_CLI_CREDENTIALS'
);

const antigravityCreds: TokenData[] = parseCredentialsEnv(
  import.meta.env.VITE_ANTIGRAVITY_CREDENTIALS,
  'VITE_ANTIGRAVITY_CREDENTIALS'
);

/**
 * Get all available Gemini CLI credentials
 */
export function getGeminiCliCredentials(): TokenData[] {
  return geminiCliCreds;
}

/**
 * Get all available Antigravity credentials
 */
export function getAntigravityCredentials(): TokenData[] {
  return antigravityCreds;
}

/**
 * Get credentials for a specific client type
 */
export function getCredentials(clientType: 'GEMINI-CLI' | 'ANTIGRAVITY'): TokenData[] {
  if (clientType === 'GEMINI-CLI') {
    return getGeminiCliCredentials();
  }
  return getAntigravityCredentials();
}

/**
 * Get a random credential for load balancing
 */
export function getRandomCredential(clientType: 'GEMINI-CLI' | 'ANTIGRAVITY'): TokenData | null {
  const creds = getCredentials(clientType);
  if (creds.length === 0) return null;
  return creds[Math.floor(Math.random() * creds.length)];
}

/**
 * Check if credentials are available
 */
export function hasCredentials(clientType: 'GEMINI-CLI' | 'ANTIGRAVITY' = 'GEMINI-CLI'): boolean {
  return getCredentials(clientType).length > 0;
}

// Log credential status on load
console.log('[Credentials] Loaded:', {
  geminiCli: geminiCliCreds.length,
  antigravity: antigravityCreds.length
});
