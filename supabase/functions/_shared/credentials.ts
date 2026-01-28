/**
 * Credential Management for Agent Edge Functions
 * 
 * Loads OAuth credentials from environment variables and manages token rotation.
 * Credentials are stored as AGENT_CREDENTIALS secret (JSON array of token objects).
 */

export interface TokenData {
  email: string;
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  project_id?: string;
}

export interface Credential {
  accessToken: string;
  refreshToken: string | null;
  clientId: string;
  clientSecret: string;
  projectId: string | null;
  accountName: string;
  expiry: Date | null;
}

// Client configurations - same as agent.js
export const CLIENT_CONFIGS: Record<string, {
  id: string;
  secret: string;
  credsFolder: string;
  scopes: string[];
}> = {
  "GEMINI-CLI": {
    id: "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com",
    secret: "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",
    credsFolder: "gemini-cli",
    scopes: [
      "https://www.googleapis.com/auth/cloud-platform",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
    ],
  },
  ANTIGRAVITY: {
    id: "1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com",
    secret: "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",
    credsFolder: "antigravity",
    scopes: [
      "https://www.googleapis.com/auth/cloud-platform",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/cclog",
      "https://www.googleapis.com/auth/experimentsandconfigs",
    ],
  },
};

/**
 * Create a Credential object from TokenData
 */
export function createCredential(tokenData: TokenData, clientType: string = 'GEMINI-CLI'): Credential {
  const config = CLIENT_CONFIGS[clientType];
  if (!config) throw new Error(`Invalid clientType: ${clientType}`);
  
  return {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token || null,
    clientId: config.id,
    clientSecret: config.secret,
    projectId: tokenData.project_id || null,
    accountName: tokenData.email || 'unknown',
    expiry: tokenData.expiry_date ? new Date(tokenData.expiry_date) : null,
  };
}

/**
 * Check if credential is expired
 */
export function isExpired(credential: Credential): boolean {
  if (!credential.expiry) return false;
  return new Date() >= credential.expiry;
}

/**
 * Check if credential is valid (has token and not expired)
 */
export function isValid(credential: Credential): boolean {
  return !!credential.accessToken && !isExpired(credential);
}

/**
 * Refresh a credential's access token
 */
export async function refreshCredential(credential: Credential): Promise<Credential> {
  if (!credential.refreshToken) {
    console.warn("[Credential] No refresh token available. Using existing access token.");
    return credential;
  }

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: credential.clientId,
        client_secret: credential.clientSecret,
        refresh_token: credential.refreshToken,
        grant_type: "refresh_token",
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error_description || errorData.error || `HTTP ${response.status}`;
      console.error("[Credential] Token refresh failed:", errorMsg);

      if (response.status === 400 || response.status === 401) {
        console.warn("[Credential] Refresh failed, but will try existing token.");
        return credential;
      }
      throw new Error(`Token refresh failed: ${errorMsg}`);
    }

    const data = await response.json();
    return {
      ...credential,
      accessToken: data.access_token,
      expiry: new Date(Date.now() + data.expires_in * 1000),
    };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    console.error("[Credential] Refresh error:", msg);
    return credential;
  }
}

/**
 * Load credentials from environment variable
 */
export function loadCredentials(clientType: string = 'GEMINI-CLI'): Credential[] {
  const credsJson = Deno.env.get('AGENT_CREDENTIALS');
  if (!credsJson) {
    console.warn('[Credentials] AGENT_CREDENTIALS not configured');
    return [];
  }
  
  try {
    const tokenDataArray: TokenData[] = JSON.parse(credsJson);
    const credentials = tokenDataArray
      .filter(td => td.access_token)
      .map(td => createCredential(td, clientType));
    
    console.log(`[Credentials] Loaded ${credentials.length} credentials for ${clientType}`);
    return credentials;
  } catch (e) {
    console.error('[Credentials] Failed to parse AGENT_CREDENTIALS:', e);
    return [];
  }
}

/**
 * Credential Pool Manager - handles rotation and fallback
 */
export class CredentialPool {
  private credentials: Credential[];
  private currentIndex = 0;
  private exhaustedIndices = new Set<number>();
  
  constructor(clientType: string = 'GEMINI-CLI') {
    this.credentials = loadCredentials(clientType);
  }
  
  get current(): Credential | null {
    if (this.credentials.length === 0) return null;
    return this.credentials[this.currentIndex];
  }
  
  get isEmpty(): boolean {
    return this.credentials.length === 0;
  }
  
  get allExhausted(): boolean {
    return this.exhaustedIndices.size >= this.credentials.length;
  }
  
  /**
   * Ensure the current credential has a valid token
   */
  async ensureActiveToken(): Promise<Credential | null> {
    const cred = this.current;
    if (!cred) return null;
    
    if (!isValid(cred) && cred.refreshToken) {
      try {
        const refreshed = await refreshCredential(cred);
        this.credentials[this.currentIndex] = refreshed;
        return refreshed;
      } catch (e) {
        console.warn("[CredentialPool] Token refresh failed, continuing with existing token:", e);
      }
    }
    
    return cred;
  }
  
  /**
   * Mark current credential as exhausted and rotate to next
   * Returns true if rotation successful, false if all exhausted
   */
  rotate(): boolean {
    this.exhaustedIndices.add(this.currentIndex);
    
    for (let i = 0; i < this.credentials.length; i++) {
      const idx = (this.currentIndex + 1 + i) % this.credentials.length;
      if (!this.exhaustedIndices.has(idx) && this.credentials[idx].projectId) {
        this.currentIndex = idx;
        console.log(`[CredentialPool] Rotated to credential ${idx + 1}/${this.credentials.length}`);
        return true;
      }
    }
    
    console.warn("[CredentialPool] All credentials exhausted");
    return false;
  }
  
  /**
   * Reset the pool for a new request
   */
  reset(): void {
    this.exhaustedIndices.clear();
    this.currentIndex = 0;
  }
}
