# O5 Fetch — AI Research Assistant

A React-based AI chat application featuring a multi-stage agentic research pipeline powered by Google's Gemini API. Supports standard chat, deep research mode with web search grounding, conversation branching, file attachments, and voice input.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Agent Pipeline](#agent-pipeline)
- [Key Features](#key-features)
- [Development](#development)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                           UI Layer                                  │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────────┐│
│  │  ChatApp    │  │ MessageInput │  │  MessageList + Bubbles      ││
│  │  (layout)   │  │ (input/voice)│  │  (rendering/branching)      ││
│  └──────┬──────┘  └──────┬───────┘  └─────────────┬───────────────┘│
└─────────┼────────────────┼────────────────────────┼─────────────────┘
          │                │                        │
          ▼                ▼                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        State Layer                                  │
│  ┌──────────────────────┐  ┌────────────────────────────────────┐  │
│  │  ConversationContext │  │  useChat (orchestration hook)      │  │
│  │  (conversations,     │  │  (streaming, callbacks, branching) │  │
│  │   projects, CRUD)    │  │                                    │  │
│  └──────────┬───────────┘  └──────────────────┬─────────────────┘  │
└─────────────┼─────────────────────────────────┼─────────────────────┘
              │                                 │
              ▼                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       Agent Layer                                   │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │                    AgentOrchestrator                           ││
│  │  ┌──────────────┐                    ┌───────────────────────┐ ││
│  │  │ Intent       │──── CHAT ────────▶ │ Direct LLM Streaming  │ ││
│  │  │ Classifier   │                    └───────────────────────┘ ││
│  │  │              │                    ┌───────────────────────┐ ││
│  │  │              │──── RESEARCH ────▶ │ ResearchPipeline      │ ││
│  │  └──────────────┘                    │  ├─ Plan              │ ││
│  │                                      │  ├─ Investigate       │ ││
│  │                                      │  ├─ Analyze           │ ││
│  │                                      │  ├─ Critique          │ ││
│  │                                      │  ├─ Synthesize        │ ││
│  │                                      │  └─ Write Artifact    │ ││
│  │                                      └───────────────────────┘ ││
│  └────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    External Services                                │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────────┐│
│  │ Gemini API   │  │ Web Search   │  │ Firebase (sync/share)     ││
│  │ (credentials)│  │ (grounding)  │  │ Supabase (storage/audio)  ││
│  └──────────────┘  └──────────────┘  └────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + shadcn/ui |
| State | React Context + TanStack Query |
| AI Backend | Gemini Web (zero-credential `auto` / `4 Hydrogen`, optional `ANTIGRAVITY` fallback) |
| Persistence | Firebase Realtime DB + Supabase Storage |
| Voice | Web Speech API (browser-native) |

---

## Project Structure

### `/src/components/`

#### `ChatApp.tsx`
Main application shell. Manages:
- Panel layout (sidebar, chat, sources, artifacts)
- Keyboard shortcuts (Cmd+K search, Cmd+B sidebar)
- Artifact sharing flow
- Mobile responsiveness

#### `chat/` — Chat UI Components

| File | Purpose |
|------|---------|
| `MessageInput.tsx` | Text input with file attachments, voice input, mode toggle (chat/research). Handles RAF-batched live transcription. |
| `MessageList.tsx` | Renders conversation with scroll management, streaming indicators, branch navigation. |
| `UserBubble.tsx` | User message display with attachments, edit capability. |
| `AssistantBubble.tsx` | Assistant message with thinking display, sources preview, grounding citations, artifacts. |
| `BranchNavigator.tsx` | UI for navigating conversation branches (edit/regenerate history). |
| `MarkdownRenderer.tsx` | Variant-aware markdown with syntax highlighting (prism-react-renderer), heading hierarchy. |
| `CodeBlock.tsx` | Syntax-highlighted code with copy button, language detection. |
| `ThinkingDisplay.tsx` | Expandable thinking/reasoning display for research mode. |
| `LiveThinking.tsx` | Streaming thought animation during generation. |
| `LatentSpaceThinking.tsx` | Animated "thinking" indicator before thoughts appear. |
| `ArtifactViewer.tsx` | Side panel for viewing/sharing generated research artifacts. |
| `SourcesPanel.tsx` | Full sources list with metadata, favicons, snippets. |
| `SourcesPreview.tsx` | Compact inline sources preview in messages. |
| `GroundingPanel.tsx` | Displays web search grounding metadata from model. |
| `CitedText.tsx` | Renders text with inline citation markers linked to sources. |
| `VoiceInputButton.tsx` | Microphone button with level visualization, state management. |
| `FilePreview.tsx` | Attachment preview cards (images, documents, video thumbnails). |
| `AttachmentGrid.tsx` | Grid layout for multiple attachments. |
| `AttachmentLightbox.tsx` | Fullscreen image/video viewer. |
| `EditableMessage.tsx` | Inline message editing with branch creation. |
| `ConversationSearch.tsx` | Cmd+K search across all conversations. |

#### `chat/sidebar/` — Sidebar Components

| File | Purpose |
|------|---------|
| `ChatSidebar.tsx` | Conversation list, project folders, new chat button. |
| `ConversationItem.tsx` | Single conversation row with rename, delete, pin actions. |
| `ProjectSection.tsx` | Collapsible project folder with conversations. |
| `CreateProjectDialog.tsx` | Modal for creating new project folders. |
| `ProjectSettingsDialog.tsx` | Project rename, color, icon customization. |
| `ProjectIconPicker.tsx` | Icon selection grid for projects. |

#### `auth/`
| File | Purpose |
|------|---------|
| `AuthButton.tsx` | Sign in/out button with user avatar. |

#### `ui/` — shadcn/ui Components
Pre-configured design system components (Button, Dialog, Sheet, ScrollArea, etc.).

---

### `/src/hooks/`

| Hook | Purpose |
|------|---------|
| `useChat.ts` | **Core orchestration hook**. Manages message streaming, callbacks routing, abort handling, branch management, artifact creation. |
| `useUniversalVoiceInput.ts` | Cross-browser voice input with interim results, error recovery, mobile optimizations. |
| `useMicrophoneLevel.ts` | Audio level monitoring for voice visualization. |
| `useFirebaseSync.ts` | Bidirectional Firebase sync for conversations. |
| `usePanelLayout.ts` | Panel state machine (sidebar, sources, artifacts). |
| `useArtifactViewer.ts` | Artifact panel state and sharing logic. |
| `useKeyboardShortcuts.ts` | Global keyboard shortcut bindings. |
| `useLocalStorage.ts` | Typed localStorage wrapper with SSR safety. |
| `useSourceMetadata.ts` | Fetches favicons and metadata for sources. |
| `useImmediateUpload.ts` | Instant file upload to Supabase Storage. |
| `useDebounce.ts` | Debounced value hook. |

---

### `/src/services/agent/` — Agent Pipeline

The agent layer implements a multi-stage research pipeline with tool-enabled LLM calls.

#### Core Files

| File | Purpose |
|------|---------|
| `index.ts` | Public API exports, singleton instance. |
| `types.ts` | Core interfaces: `AgentService`, `AgentCallbacks`, `StreamChunk`, `FileData`. |
| `realAgent.ts` | `RealAgentService` implementation using orchestrator. |
| `orchestrator.ts` | **AgentOrchestrator** — Routes between chat and research modes, manages credential rotation. |
| `agentCore.ts` | Low-level Gemini API wrapper, model configuration, tool definitions. |
| `researchPipeline.ts` | **ResearchPipeline** — Multi-stage agentic workflow (Plan → Investigate → Analyze → Critique → Synthesize → Write). |
| `schemas.ts` | Zod schemas for structured outputs, system prompts for each stage. |
| `credentials.ts` | Multi-account credential rotation with usage tracking. |
| `groundingAccumulator.ts` | Collects and deduplicates grounding data across pipeline stages. |

#### Pipeline Stages (Research Mode)

```
User Query
    │
    ▼
┌─────────────────┐
│   PLANNER       │  Decomposes query into research questions
│   (structured)  │  Output: ResearchPlan { questions, approach, scope }
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  INVESTIGATOR   │  Executes web searches via Google Search tool
│  (tool-enabled) │  Collects sources, grounding chunks
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   ANALYST       │  Synthesizes findings into key insights
│   (structured)  │  Output: AnalysisResult { insights, evidence, gaps }
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    CRITIC       │  Evaluates analysis quality, identifies weaknesses
│   (structured)  │  Output: CritiqueResult { strengths, weaknesses, suggestions }
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  SYNTHESIZER    │  Resolves contradictions, builds coherent narrative
│   (structured)  │  Output: SynthesisResult { themes, resolution, structure }
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    WRITER       │  Generates final markdown artifact with citations
│   (streaming)   │  Output: Streamed artifact content
└─────────────────┘
```

**Key Design Decisions:**
- All stages have tool access (Google Search, URL Context) for RAG capability
- Structured outputs use `responseFormat` with strict JSON schemas
- Grounding metadata is accumulated and passed through all stages
- Credential rotation prevents rate limiting across multiple accounts

---

### `/src/services/search/`

| File | Purpose |
|------|---------|
| `searchCore.ts` | `SearchService` — Web search and image search with result enrichment. |

---

### `/src/services/firebase/`

| File | Purpose |
|------|---------|
| `conversationSync.ts` | Realtime conversation sync with Firebase. |
| `projectSync.ts` | Project folder sync. |
| `sharingService.ts` | Conversation share link generation. |
| `artifactSharingService.ts` | Artifact-specific sharing with public URLs. |
| `storageService.ts` | Firebase Storage file operations. |

---

### `/src/services/supabase/`

| File | Purpose |
|------|---------|
| `storageService.ts` | Supabase Storage for file attachments (50MB limit). |

---

### `/src/contexts/`

| Context | Purpose |
|---------|---------|
| `ConversationContext.tsx` | Global conversation state, CRUD operations, project management, Firebase sync coordination. |
| `AuthContext.tsx` | Firebase authentication state. |

---

### `/src/types/`

| File | Purpose |
|------|---------|
| `conversation.ts` | Core types: `Message`, `Conversation`, `Artifact`, `Source`, `GroundingMetadata`, `Project`, branching types. |
| `user.ts` | User profile types. |

---

### `/src/pages/`

| Page | Route | Purpose |
|------|-------|---------|
| `Index.tsx` | `/` | Main chat application. |
| `SharedResearch.tsx` | `/shared/:shareId` | Public shared conversation view. |
| `SharedArtifact.tsx` | `/research/:shareId` | Public shared artifact view. |
| `NotFound.tsx` | `*` | 404 page. |

---

### `/src/credentials/`

Contains OAuth credentials for Gemini API access:
- `gemini-cli/` — Gemini CLI credentials (primary)
- `antigravity/` — Backup credential set

Credentials are rotated automatically to prevent rate limiting.

---

### `/supabase/functions/`

Edge functions deployed to Supabase:

| Function | Purpose |
|----------|---------|
| `fetch-link-preview/` | Fetches Open Graph metadata for URL previews. |
| `transcribe-audio/` | Audio transcription endpoint (if backend voice is enabled). |

---

### `/src/lib/`

| File | Purpose |
|------|---------|
| `agent.ts` | Gemini API client library (TypeScript module, sets window.Agent global). |
| `googleSearch.ts` | Google Search integration (TypeScript module, sets window.GoogleSearch global). |

---

## Agent Pipeline

### Mode Detection

The orchestrator uses an intent classifier to route requests:

```typescript
// Intent classification prompt
"Classify the user's intent as RESEARCH or CHAT.
RESEARCH: Questions requiring web search, multiple sources, comprehensive analysis.
CHAT: Simple questions, conversation, tasks without external information."
```

### Chat Mode Flow

```
User Message → Intent=CHAT → Direct Gemini streaming → UI callbacks
```

### Research Mode Flow

```
User Message → Intent=RESEARCH → ResearchPipeline
    │
    ├─ onThinking(stage, content)     // UI updates thinking display
    ├─ onSource(source)               // UI adds to sources panel
    ├─ onGrounding(metadata)          // UI shows citations
    ├─ onArtifactStart(name)          // UI creates artifact card
    ├─ onArtifactContent(id, chunk)   // UI streams artifact text
    ├─ onArtifactComplete(id)         // UI marks artifact ready
    └─ onComplete()                   // UI finalizes message
```

### Callback Interface

```typescript
interface AgentCallbacks {
  onThinking: (topic: string | undefined, thought: string) => void;
  onSearchQueries?: (queries: string[]) => void;
  onSource: (source: Source) => void;
  onImage: (image: ImageSource) => void;
  onContent: (content: string) => void;
  onGrounding?: (grounding: GroundingMetadata) => void;
  onArtifactStart: (name: string) => string;
  onArtifactContent: (artifactId: string, content: string) => void;
  onArtifactComplete: (artifactId: string) => void;
  onComplete: () => void;
  onError: (error: string) => void;
}
```

---

## Key Features

### Conversation Branching

Messages support tree-based branching for edit/regenerate workflows:

```typescript
interface Message {
  // ...
  parentMessageId?: string | null;  // Links to parent in tree
  siblingIds?: string[];            // Other messages at same branch point
  siblingIndex?: number;            // Position in siblings
}
```

Navigation UI shows `← 1/3 →` style controls for branch traversal.

### Voice Input

Browser-native Web Speech API with:
- Interim result streaming (live text as you speak)
- RAF-batched UI updates for performance
- Race condition guards (prevents late results after stop)
- Mobile-optimized restart logic

### File Attachments

- Immediate upload to Supabase Storage on selection
- Progress indicators with circular rings
- Image/video thumbnails with lazy loading
- MIME type sanitization for Gemini compatibility

### Grounding & Citations

Research responses include:
- `GroundingMetadata` with source chunks
- `GroundingSupport` mapping text spans to sources
- Inline `[1]` style citation markers
- Click-to-expand source details

---

## Development

### Prerequisites

- Node.js 18+
- npm or bun

### Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### Environment Variables

Required in `.env` for Supabase / deployed hosting:
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
# Required when deployed to Firebase Hosting; local `npm run dev` proxies `/api/gemini-web` automatically.
# Can point to your Supabase Edge Function (`https://<project-ref>.supabase.co/functions/v1/gemini-web`) or `gemini-web-proxy/`:
VITE_GEMINI_WEB_PROXY_URL=https://your-project-ref.supabase.co/functions/v1/gemini-web
```

`GEMINI-WEB` requires zero OAuth credentials out of the box. Deploy `supabase/functions/gemini-web` (existing Supabase project) or standalone `gemini-web-proxy/` on an unflagged Node host for Firebase Hosting (anonymous Cloudflare Workers edge IPs hit Google's `/sorry/` check), or optionally configure `VITE_CLOUDCODE_PROXY_URL` + runtime `ANTIGRAVITY` credentials.

### Build

```bash
npm run build
```

### Testing

```bash
npm run test
```

---

## License

This project is licensed under the MIT License — see [LICENSE](./LICENSE) for details.
