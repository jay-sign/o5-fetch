# Agent.js - Gemini API Client

A JavaScript client for Google's Gemini/Cloud Code API with streaming, chat memory, and multi-account support.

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
const { Agent } = require('./agent.js');

// Initialize agent
const agent = await Agent.create({
    credsDir: './.credentials',
    model: 'gemini-3-pro-preview',
    clientType: 'GEMINI-CLI'
});

// Stream a response
for await (const chunk of agent.ask('Hello!')) {
    process.stdout.write(chunk.text || '');
}

// Get complete response
const response = await agent.collect('What is 2+2?');
console.log(response.text);    // "4"
console.log(response.thought); // Model's reasoning (if available)
```

---

## Installation

### 1. Add Credentials

Create credential files in `.credentials/<client-folder>/`:

```
your-project/
├── .credentials/
│   ├── gemini-cli/           # For GEMINI-CLI client
│   │   └── account@gmail.com.json
│   └── antigravity/          # For ANTIGRAVITY client
│       └── account@gmail.com.json
├── agent.js
└── your-app.js
```

### 2. Credential File Format

Each JSON file should contain:

```json
{
    "access_token": "ya29.xxxxx",
    "refresh_token": "1//xxxxx",
    "expiry_date": 1706000000000,
    "project_id": "your-project-id"
}
```

> **Note:** If `project_id` is missing, the agent will automatically fetch and save it on first use.

---

## Client Types & Models

> ⚠️ **IMPORTANT:** Each client type only supports specific models. Using an unsupported model will cause errors!

### GEMINI-CLI (Recommended)

Best for: **Research, RAG, Agentic workflows**

| Model                    | Description                         |
| ------------------------ | ----------------------------------- |
| `gemini-3-pro-preview`   | Latest Pro model with full features |
| `gemini-3-flash-preview` | Fast, lightweight                   |

✅ **Supports tools** (Google Search, URL Context)

```javascript
const agent = await Agent.create({
    clientType: 'GEMINI-CLI',
    model: 'gemini-3-pro-preview'  // or 'gemini-3-flash-preview'
});
```

### ANTIGRAVITY

Best for: **High-compute tasks, code generation**

| Model               | Description        |
| ------------------- | ------------------ |
| `gemini-3-pro-high` | High-compute model |
| `gemini-3-flash`    | Fast model         |

❌ **Does NOT support tools** - Google Search and URL Context are ignored

```javascript
const agent = await Agent.create({
    clientType: 'ANTIGRAVITY',
    model: 'gemini-3-pro-high'  // or 'gemini-3-flash'
});
```

### Choosing the Right Client

| Use Case              | Client        | Model                    |
| --------------------- | ------------- | ------------------------ |
| Web research, RAG     | `GEMINI-CLI`  | `gemini-3-pro-preview`   |
| Google Search queries | `GEMINI-CLI`  | `gemini-3-pro-preview`   |
| Agentic workflows     | `GEMINI-CLI`  | `gemini-3-pro-preview`   |
| Code generation       | `ANTIGRAVITY` | `gemini-3-pro-high`      |
| Fast responses        | `GEMINI-CLI`  | `gemini-3-flash-preview` |

---

## API Reference

### Constructor Options

```javascript
const agent = await Agent.create({
    credsDir: './.credentials',       // Path to credentials folder
    model: 'gemini-3-pro-preview',    // Model name
    clientType: 'GEMINI-CLI',         // 'GEMINI-CLI' or 'ANTIGRAVITY'
    systemPrompt: 'You are helpful.', // System instruction
    credentials: [...]                 // OR pass credentials directly (for browser)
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

## Tools Support

### Available Tools

| Tool           | Description         | GEMINI-CLI | ANTIGRAVITY |
| -------------- | ------------------- | ---------- | ----------- |
| `googleSearch` | Search the web      | ✅ Works   | ❌ Ignored  |
| `urlContext`   | Fetch and read URLs | ✅ Works   | ❌ Ignored  |

### Default Tools

```javascript
// Default tools (enabled by default)
agent.tools = [
    { googleSearch: {} },
    { urlContext: {} }
];
```

### Custom Tools

```javascript
// Disable tools
agent.tools = [];

// Only URL context
agent.tools = [{ urlContext: {} }];
```

### Important Notes

> ⚠️ **ANTIGRAVITY models ignore tools!**  
> If you need Google Search or URL fetching, use `GEMINI-CLI` with `gemini-3-pro-preview`.

```javascript
// ✅ This works - tools are used
const agent = await Agent.create({
    clientType: 'GEMINI-CLI',
    model: 'gemini-3-pro-preview'
});
await agent.collect('Search for latest news about AI');

// ❌ This does NOT use tools - model ignores them
const agent = await Agent.create({
    clientType: 'ANTIGRAVITY',
    model: 'gemini-3-pro-high'
});
await agent.collect('Search for latest news about AI');  // No search performed
```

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
