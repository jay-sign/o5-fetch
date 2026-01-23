# Agent Service - LLM Integration Layer

This folder contains the agent service for connecting to LLM backends.

## Quick Start

The app currently uses a mock agent for development. To integrate a real LLM:

1. **Create your service** - Implement the `AgentService` interface
2. **Export it** - Update `index.ts` to export your implementation
3. **Done** - The rest of the app uses the service through `agentService`

## Architecture

```
src/services/agent/
├── index.ts       # Main export + default service instance
├── types.ts       # TypeScript interfaces (AgentService, AgentCallbacks, StreamChunk)
├── mockAgent.ts   # Mock implementation for development
└── README.md      # This file
```

## Key Types

### StreamChunk (matches Python backend)
```typescript
interface StreamChunk {
  text?: string;           // Partial answer text
  thought?: string;        // Partial reasoning text
  thought_topic?: string;  // Thought heading (e.g., "Planning")
  finish_reason?: string;  // Completion signal
  error?: string;          // Error message
}
```

### AgentCallbacks
```typescript
interface AgentCallbacks {
  onThinking: (topic: string | undefined, thought: string) => void;
  onSource: (source: Source) => void;
  onContent: (content: string) => void;
  onArtifactStart: (name: string) => string;
  onArtifactContent: (artifactId: string, content: string) => void;
  onArtifactComplete: (artifactId: string) => void;
  onComplete: () => void;
  onError: (error: string) => void;
}
```

### AgentService
```typescript
interface AgentService {
  run(request: AgentRequest, callbacks: AgentCallbacks): Promise<void>;
}
```

## Creating a Real LLM Implementation

### Example: Streaming API Integration

```typescript
// src/services/agent/myLLMAgent.ts
import type { AgentService, AgentRequest, AgentCallbacks, StreamChunk } from './types';
import { processStreamChunk } from './types';

export class MyLLMAgentService implements AgentService {
  private apiKey: string;
  
  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async run(request: AgentRequest, callbacks: AgentCallbacks): Promise<void> {
    const { messages, mode, abortSignal } = request;
    
    const response = await fetch('https://your-api.com/chat', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        mode,
        stream: true,
      }),
      signal: abortSignal,
    });

    if (!response.ok) {
      callbacks.onError(`API error: ${response.status}`);
      return;
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const text = decoder.decode(value);
      const lines = text.split('\n').filter(line => line.startsWith('data: '));
      
      for (const line of lines) {
        const json = line.slice(6);
        if (json === '[DONE]') {
          callbacks.onComplete();
          return;
        }
        
        const chunk: StreamChunk = JSON.parse(json);
        const { done } = processStreamChunk(chunk, callbacks);
        if (done) return;
      }
    }
    
    callbacks.onComplete();
  }
}

// Then update index.ts:
// export const agentService = new MyLLMAgentService(import.meta.env.VITE_LLM_API_KEY);
```

## Response Modes

- **chat**: Brief thinking → streaming text response
- **research**: Extended thinking → sources → artifact generation

## Cancellation

Use the `abortSignal` in `AgentRequest` to support user cancellation:

```typescript
// In your implementation
if (abortSignal?.aborted) {
  throw new DOMException('Aborted', 'AbortError');
}
```

## Testing

The mock agent simulates realistic delays and streaming behavior.
Use it to develop and test UI before connecting to a real backend.
