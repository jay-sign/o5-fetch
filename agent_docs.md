# Agent.ts - Gemini Web & Cloud Code Browser Client

A lightweight TypeScript browser client defaulting to zero-credential **Gemini Web (`GEMINI-WEB`)** with streaming, incremental search grounding, structured JSON output, attachments, and optional **Antigravity (`ANTIGRAVITY`)** fallback.

---

## Table of Contents

- [Quick Start](#quick-start)
- [Installation](#installation)
- [Client Types & Models](#client-types--models)
- [API Reference](#api-reference)
- [Response Format (Structured Output)](#response-format-structured-output)
- [Response Objects](#response-objects)
- [Tools Support](#tools-support)
- [Usage Statistics](#usage-statistics)

---

## Quick Start

```javascript
import { Agent } from '@/lib/agent';

// Zero-credential default (`GEMINI-WEB`, model `auto` -> `4 Hydrogen`)
const agent = await Agent.create({
    search: true,
});

// Stream a response
for await (const chunk of agent.ask('Hello!')) {
    console.log(chunk.text || '');
}

// Get complete response
const response = await agent.collect('What is 2+2?');
console.log(response.text);       // "4"
console.log(response.modelBadge); // "4 Hydrogen"
```

---

## Proxy & Authentication

`GEMINI-WEB` requires **no credentials** by default:
- **Local Dev / Preview (`npm run dev` / `vite preview`)**: `vite.config.ts` serves `/api/gemini-web/*` automatically using `node:https` with a 64 KB header limit.
- **Production (`Firebase Hosting`)**: Deploy the zero-dependency server in `../gemini-web-proxy/` on a Node host/VPS with an unflagged IP and set `VITE_GEMINI_WEB_PROXY_URL`.
- **Optional cookies (`4 Neon` / `4 Carbon`)**: Pass `cookies` / `atToken` in `Agent.create(...)` or set `VITE_GEMINI_WEB_COOKIES`.

---

## Client Types & Models

### GEMINI-WEB (Default — Zero Credentials)

| Model | Description | Anonymous? |
| ----- | ----------- | ---------- |
| `auto` / `default` | Resolves cleanly to `4 Hydrogen` | ✅ Yes |
| `hydrogen` / `fast` | `4 Hydrogen` everyday tier | ✅ Yes |
| `neon` / `thinking` | `4 Neon` (falls back to `4 Hydrogen` when anonymous) | Cookies for full tier |
| `carbon` / `code` | `4 Carbon` (falls back to `4 Hydrogen` when anonymous) | Cookies for full tier |

`GEMINI-CLI` is retired and throws an error if selected.

### ANTIGRAVITY (Optional OAuth Fallback)

Requires runtime OAuth tokens passed via `credentials` or `setAntigravityCredentials()` and a `/v1internal` Cloud Code proxy (`VITE_CLOUDCODE_PROXY_URL` or `/api/cloudcode`).

---

## API Reference

### Constructor Options

```javascript
const agent = await Agent.create({
    model: 'auto',                    // 'auto', 'hydrogen', 'neon', 'carbon'
    clientType: 'GEMINI-WEB',         // 'GEMINI-WEB' (default) or 'ANTIGRAVITY'
    systemPrompt: 'You are helpful.', // System instruction
    search: true,                     // Enable Gemini Web search grounding
    tempChat: true,                   // Isolated ephemeral chat routing
    cookies: null,                    // Optional cookies for 4 Neon / 4 Carbon
    proxyUrl: null,                   // Optional override (defaults to VITE_GEMINI_WEB_PROXY_URL or /api/gemini-web)
});
```

### `ask(prompt, options?)` → `AsyncGenerator<StreamChunk>`

Stream a single response:

```javascript
for await (const chunk of agent.ask('Tell me a joke')) {
    if (chunk.text) process.stdout.write(chunk.text);
    if (chunk.thought) console.log('[Thinking]', chunk.thought);
}
```

With files:

```javascript
for await (const chunk of agent.ask('Describe this image', {
    files: ['https://example.com/image.png']
})) {
    console.log(chunk.text);
}
```

### `collect(prompt, options?)` → `Promise<Response>`

Get the complete response (streams internally, returns when done):

```javascript
const response = await agent.collect('What is the capital of France?');

console.log(response.text);      // "Paris"
console.log(response.thought);   // Model's reasoning
console.log(response.json);      // Auto-parsed JSON (if response is JSON)
```

### `chat(prompt, options?)` → `AsyncGenerator<StreamChunk>`

Chat with conversation memory:

```javascript
// First message
for await (const c of agent.chat('My name is Jay')) {
    process.stdout.write(c.text || '');
}

// Follow-up (remembers context)
for await (const c of agent.chat('What is my name?')) {
    process.stdout.write(c.text || '');  // "Your name is Jay"
}

// Clear memory
agent.clearMemory();
```

### `withContext(systemPrompt)` → `Agent`

Create new agent with different system prompt (shares credentials):

```javascript
const coder = agent.withContext('You are an expert Python developer.');

for await (const c of coder.ask('Write a hello world')) {
    console.log(c.text);
}
```

---

## Response Format (Structured Output)

Force the model to return JSON matching a specific schema.

### JavaScript Usage

Set `agent.responseFormat` to a JSON Schema object:

```javascript
// Define your schema
agent.responseFormat = {
    type: 'object',
    properties: {
        answer: {
            type: 'string',
            description: 'The answer to the question'
        },
        confidence: {
            type: 'number',
            description: 'Confidence score from 0 to 1'
        },
        sources: {
            type: 'array',
            items: { type: 'string' },
            description: 'List of sources'
        }
    },
    required: ['answer', 'confidence']
};

// Now responses will be structured JSON
const response = await agent.collect('What is the capital of France?');

// Auto-parsed JSON
const data = response.json;
console.log(data.answer);     // "Paris"
console.log(data.confidence); // 0.99
console.log(data.sources);    // ["Wikipedia", ...]
```

### Complex Nested Schema

```javascript
agent.responseFormat = {
    type: 'object',
    properties: {
        analysis: {
            type: 'object',
            properties: {
                sentiment: { type: 'string', enum: ['positive', 'negative', 'neutral'] },
                score: { type: 'number' }
            }
        },
        keywords: {
            type: 'array',
            items: { type: 'string' }
        }
    }
};

const response = await agent.collect('Analyze: "I love this product!"');
console.log(response.json);
// { analysis: { sentiment: 'positive', score: 0.95 }, keywords: ['love', 'product'] }
```

### Python Comparison

In Python, you can pass a Pydantic model directly:

```python
from pydantic import BaseModel

class AnswerSchema(BaseModel):
    answer: str
    confidence: float
    sources: list[str]

agent.response_format = AnswerSchema
response = agent.ask("What is the capital of France?")
print(response.json)  # {'answer': 'Paris', 'confidence': 0.99, ...}
```

In JavaScript, use the equivalent JSON Schema:

```javascript
// Equivalent to the Pydantic model above
agent.responseFormat = {
    type: 'object',
    properties: {
        answer: { type: 'string' },
        confidence: { type: 'number' },
        sources: { type: 'array', items: { type: 'string' } }
    },
    required: ['answer', 'confidence', 'sources']
};
```

### Resetting Response Format

```javascript
agent.responseFormat = null;  // Back to normal text responses
```

---

## Response Objects

### `StreamChunk` (from streaming methods)

```javascript
{
    text: string | null,        // Response text chunk
    thought: string | null,     // Model's reasoning chunk
    thoughtTopic: string | null, // Detected heading (e.g., "Plan", "Analysis")
    finishReason: string | null, // "STOP" when complete
    error: string | null         // Error message if failed
}
```

### `Response` (from `collect()`)

```javascript
{
    text: string | null,         // Complete response text
    thought: string | null,      // Complete reasoning
    finishReason: string | null,
    error: string | null,

    // Getter - auto-parses JSON (handles markdown code blocks)
    json: object | null
}
```

Example with `json` getter:

````javascript
const response = await agent.collect('Return JSON: {"name": "Jay"}');

// Works even if response is wrapped in markdown:
// ```json
// {"name": "Jay"}
// ```

console.log(response.json);  // { name: "Jay" }
````

---

## Search Grounding Support

On `GEMINI-WEB`, web search grounding is controlled via `agent.search` (`boolean`):

```javascript
// Search enabled (default)
const searchAgent = await Agent.create({ search: true });

// Disable search for pure JSON / offline transformation stages
const jsonAgent = searchAgent.withContext('Return only JSON.', { search: false, tempChat: true });
```

On optional `ANTIGRAVITY`, `agent.tools` stays empty or uses `{ googleSearch: {} }` / `{ urlContext: {} }` via Cloud Code API.

---

## Usage Statistics

### Show Quota Usage

```javascript
await agent.showUsage();
// Output:
// account@gmail.com: [████████████░░░░░░░░] 60.5%
// other@gmail.com:   [██░░░░░░░░░░░░░░░░░░] 10.2%
```

### Show Available Models

```javascript
await agent.showModels();
// Output:
// Available Models: gemini-3-flash-preview, gemini-3-pro-preview
```

---

## File Attachments

```javascript
// URL
await agent.collect('Describe this', { files: ['https://example.com/image.png'] });

// Base64 object
await agent.collect('Describe this', {
    files: [{ data: 'base64string...', mimeType: 'image/png' }]
});

// Local file (Node.js only)
await agent.collect('Describe this', { files: ['./image.png'] });

// Browser File object
const fileInput = document.querySelector('input[type="file"]');
await agent.collect('Describe this', { files: [fileInput.files[0]] });
```

---

## Error Handling

```javascript
try {
    const response = await agent.collect('Hello');

    if (response.error) {
        console.error('API Error:', response.error);
    } else {
        console.log(response.text);
    }
} catch (e) {
    console.error('Network/Init Error:', e.message);
}
```

---

## License

MIT
