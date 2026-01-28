/**
 * Credential Loader for Browser
 * 
 * Loads credentials from the .credentials folder at build time
 * and provides them for use with the Agent.
 */

export interface TokenData {
  email: string;
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  project_id?: string;
}

// Import credentials directly - Vite will bundle these at build time
// Credentials are stored in src/credentials for Vite bundling

// @ts-ignore - Vite glob import
const geminiCliModules = import.meta.glob(
  '@/credentials/gemini-cli/*.json',
  { eager: true }
) as Record<string, { default?: TokenData } | TokenData>;

// @ts-ignore - Vite glob import  
const antigravityModules = import.meta.glob(
  '@/credentials/antigravity/*.json',
  { eager: true }
) as Record<string, { default?: TokenData } | TokenData>;

// Parse and organize credentials by type
const geminiCliCreds: TokenData[] = [];
const antigravityCreds: TokenData[] = [];

for (const [, module] of Object.entries(geminiCliModules)) {
  const data = (module as any).default || module;
  if (data.access_token) {
    geminiCliCreds.push(data as TokenData);
  }
}

for (const [, module] of Object.entries(antigravityModules)) {
  const data = (module as any).default || module;
  if (data.access_token) {
    antigravityCreds.push(data as TokenData);
  }
}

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
