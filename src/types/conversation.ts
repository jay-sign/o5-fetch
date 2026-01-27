// Core conversation types - designed for easy LLM integration

export type MessageRole = 'user' | 'assistant';
export type ResponseMode = 'chat' | 'research';

export interface Artifact {
  id: string;
  name: string;
  content: string;
  createdAt: number;
  isStreaming?: boolean;
}

export interface Source {
  id: string;
  url: string;
  title: string;
  siteName: string;
  favicon?: string;
  image?: string;
  type: 'article' | 'academic' | 'news' | 'report' | 'social' | 'other';
  snippet?: string;
  timestamp: number;
}

// Image source for research visuals
export interface ImageSource {
  id: string;
  url: string;
  thumbnailUrl: string;
  title?: string;
  width?: number;
  height?: number;
  sourceUrl?: string; // Page where image was found
}

export interface ThinkingStep {
  topic?: string;      // Thought heading (e.g., "Plan", "Analysis")
  content: string;     // Full thought content
  timestamp: number;
}

// File attachment for messages
// Supports both local (fresh upload) and persisted (from Supabase Storage) states
export interface FileAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string; // Display URL - either ObjectURL (local) or Supabase Storage URL (persisted)
  thumbnailUrl?: string; // Low-res thumbnail URL for progressive loading
  storagePath?: string; // Supabase Storage path (set after upload)
  isUploaded?: boolean; // True if uploaded to Supabase Storage
  file?: File; // Original file for upload (only available in current session)
}

// ============================================================================
// GROUNDING TYPES - Model's research and evidence layer
// ============================================================================

/**
 * A single source reference from web search grounding
 */
export interface GroundingChunk {
  uri: string;
  title: string;
  domain: string;
}

/**
 * Maps a text segment in the response to its supporting sources
 */
export interface GroundingSupport {
  text: string;
  startIndex: number;
  endIndex: number;
  chunkIndices: number[]; // Indices into groundingChunks array
}

/**
 * Complete grounding/search metadata from the model response
 */
export interface GroundingMetadata {
  /** Search queries the model used */
  webSearchQueries: string[];
  /** Source references (model's bibliography) */
  groundingChunks: GroundingChunk[];
  /** Text-to-source mappings for inline citations */
  groundingSupports: GroundingSupport[];
  /** Optional rendered search entry point HTML */
  searchEntryPointHtml?: string;
}

// ============================================================================
// MESSAGE TYPES
// ============================================================================

// Branching - for conversation tree navigation
export interface BranchInfo {
  parentMessageId: string | null;  // null for root messages
  branchIndex: number;             // Which branch this is (0 = original, 1 = first edit/retry, etc)
  totalBranches: number;           // Total branches at this point
  children: string[];              // IDs of child messages (responses or follow-ups)
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  
  // User-specific fields
  attachments?: FileAttachment[];
  
  // Assistant-specific fields
  mode?: ResponseMode;
  thinking?: ThinkingStep[];
  sources?: Source[];
  images?: ImageSource[];
  artifacts?: Artifact[];
  isStreaming?: boolean;
  isComplete?: boolean;
  
  // Grounding metadata from model
  grounding?: GroundingMetadata;
  
  // Error/interruption state
  isFailed?: boolean;
  failedAt?: 'thinking' | 'searching' | 'writing' | 'synthesizing';
  errorMessage?: string;
  
  // Branching fields
  branchId?: string;               // Unique ID for this branch path
  parentMessageId?: string | null; // The message this is a response/edit of
  siblingIds?: string[];           // Other messages at same branch point (for navigation)
  siblingIndex?: number;           // Index in siblings array (0-based)
}

// Queue status for messages waiting to be sent
export type QueueStatus = 'queued' | 'paused' | 'cancelled';

export interface QueuedMessage {
  id: string;
  conversationId: string;
  content: string;
  mode: ResponseMode;
  status: QueueStatus;
  createdAt: number;
}

// Conversation status for UI indicators
export type ConversationStatus = 'idle' | 'generating' | 'queued';

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  status?: ConversationStatus;
  /** User's preferred mode for this conversation (persists toggle state) */
  preferredMode?: ResponseMode;
  /**
   * Timestamp when deep research was actually executed in this conversation.
   * Set ONLY when the research pipeline starts (not when user selects research mode).
   * If undefined/null, research has not been used yet.
   * 
   * This is the SINGLE SOURCE OF TRUTH for research usage tracking.
   */
  researchExecutedAt?: number;
  /** @deprecated Use researchExecutedAt instead. Kept for migration compatibility. */
  hasUsedResearch?: boolean;
  /** Custom title set by user (overrides auto-generated title) */
  customTitle?: string;
  /** Whether this conversation is pinned to top */
  isPinned?: boolean;
  /** Project/folder ID this conversation belongs to */
  projectId?: string;
}

// ============================================================================
// PROJECT/FOLDER TYPES
// ============================================================================

export type ProjectIcon = 
  | 'folder' | 'briefcase' | 'rocket' | 'star' | 'heart' 
  | 'zap' | 'target' | 'compass' | 'gem' | 'crown'
  | 'flame' | 'leaf' | 'moon' | 'sun' | 'cloud'
  | 'book' | 'code' | 'palette' | 'music' | 'camera';

export type ProjectColor = 
  | 'slate' | 'red' | 'orange' | 'amber' | 'lime'
  | 'emerald' | 'teal' | 'cyan' | 'blue' | 'violet'
  | 'purple' | 'pink' | 'rose'
  | 'custom'; // For custom hex colors

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Order for manual sorting */
  order?: number;
  /** Project icon */
  icon?: ProjectIcon;
  /** Project theme color */
  color?: ProjectColor;
  /** Custom hex color (used when color is 'custom') */
  customColor?: string;
}

// Note: Agent-related types (AgentRequest, StreamChunk, AgentCallbacks) 
// are now in src/services/agent/types.ts for better organization
