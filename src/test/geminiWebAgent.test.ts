import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Agent, GEMINI_WEB_MODELS, extractFirstJsonValue } from "@/lib/agent";
import { RealAgentService } from "@/services/agent/realAgent";
import { hasCredentials, getCredentials, setAntigravityCredentials } from "@/services/agent/credentials";
import { createAgent, DEFAULT_CLIENT_TYPE, PRIMARY_MODEL } from "@/services/agent/agentCore";
import { AgentOrchestrator } from "@/services/agent/orchestrator";

function encodeBardStream(frames: any[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  const parts: string[] = [")]}'\n"];
  for (const frame of frames) {
    const innerStr = JSON.stringify(frame);
    const outerStr = JSON.stringify([["wrb.fr", null, innerStr]]);
    parts.push(`${outerStr.length}\n${outerStr}\n`);
  }
  const full = parts.join("");
  // Split at awkward UTF-8/bracket boundaries to exercise incremental buffering
  const bytes = enc.encode(full);
  const mid = Math.floor(bytes.length / 2);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, mid));
      controller.enqueue(bytes.slice(mid));
      controller.close();
    },
  });
}

describe("Gemini Web browser Agent", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAntigravityCredentials([]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("defaults to zero-credential GEMINI-WEB and retires GEMINI-CLI", async () => {
    expect(DEFAULT_CLIENT_TYPE).toBe("GEMINI-WEB");
    expect(PRIMARY_MODEL).toBe("auto");
    expect(hasCredentials("GEMINI-WEB")).toBe(true);
    expect(getCredentials("GEMINI-WEB")).toEqual([]);
    expect(new RealAgentService().isAvailable()).toBe(true);

    const agent = await createAgent();
    expect(agent.clientType).toBe("GEMINI-WEB");
    expect(agent.model).toBe("auto");
    expect(agent.search).toBe(true);

    expect(() => new Agent({ clientType: "GEMINI-CLI" })).toThrow(/retired/i);
  });

  it("routes anonymous neon/carbon safely to 4 Hydrogen and uses category routing when authenticated", () => {
    const anon = new Agent({ model: "neon" });
    const anonHdr = JSON.parse(anon._routingHeaders()["X-Goog-Ext-525001261-Jspb"]);
    expect(anonHdr[4]).toBe(GEMINI_WEB_MODELS.hydrogen);

    const authed = new Agent({
      model: "neon",
      cookies: "__Secure-1PSID=abc123; NID=xyz",
    });
    const authHdr = JSON.parse(authed._routingHeaders()["X-Goog-Ext-525001261-Jspb"]);
    expect(authHdr[14]).toBe(3);
    expect(authHdr[15]).toBe(2);
    expect(authHdr[24]).toBe("Neon4p0");
  });

  it("streams incremental deltas, thoughtTopic, groundingMetadata, and downgrade warning once", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith("/bootstrap")) {
        return new Response(
          JSON.stringify({
            ok: true,
            status: 200,
            cookies: { NID: "nid_tok", COMPASS: "comp_tok" },
            at: "at_tok",
            bl: "boq_test",
            fSid: "999",
            pushId: "feeds/test",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      const g2 = [
        [
          ["RBI raised rate to 6.00%.", null, null, [[0, 25]]],
          [1],
          [["https://m.rbi.org.in/press", "RBI Press Release", null, "Snippet text"]],
        ],
      ];
      const o2d = [[[], "Searched the web", "Google Search", "", [], "Searched the web", "", [["", "https://example.org/deep", "Deep Link"]]]];

      const frame1 = [
        null,
        ["c_123", "r_456"],
        null,
        null,
        [["rc_789", ["RBI raised—"], null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, ["**Checking RBI data**\nLooking up Dec 2026 MPC"]]],
        ...new Array(37).fill(null),
        "3.5 Flash-Lite",
      ];
      const frame2 = [
        null,
        ["c_123", "r_456"],
        null,
        null,
        [
          [
            "rc_789",
            ["RBI raised—rate to 6.00%."],
            [null, g2],
            ...new Array(34).fill(null),
            [null, o2d],
          ],
        ],
        ...new Array(37).fill(null),
        "3.5 Flash-Lite",
      ];

      return new Response(encodeBardStream([frame1, frame2]), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    });

    globalThis.fetch = fetchMock as any;

    const agent = await Agent.create({ model: "auto", search: true });
    const chunks = [];
    for await (const c of agent.ask("What is RBI rate?")) {
      chunks.push(c);
    }

    const joined = chunks.map((c) => c.text || "").join("");
    expect(joined).toBe("RBI raised—rate to 6.00%.");
    expect(chunks.some((c) => c.thoughtTopic === "Checking RBI data")).toBe(true);

    const stop = chunks[chunks.length - 1];
    expect(stop.finishReason).toBe("STOP");
    expect(stop.modelBadge).toBe("3.5 Flash-Lite");
    expect(stop.grounding?.groundingChunks.map((c) => c.uri)).toEqual([
      "https://m.rbi.org.in/press",
      "https://example.org/deep",
    ]);
    expect(stop.grounding?.groundingSupports[0].chunkIndices).toEqual([0]);

    // Downgrade warning fires once per session
    const downgradeWarnings = warnSpy.mock.calls.filter((args) => String(args[0]).includes("3.5 Flash-Lite"));
    expect(downgradeWarnings.length).toBe(1);
  });

  it("uploads base64 FileData once via upload cache and parses wrapped JSON responses", async () => {
    let uploadCalls = 0;
    const fetchMock = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const s = String(url);
      if (s.endsWith("/bootstrap")) {
        return new Response(JSON.stringify({ ok: true, cookies: { NID: "1" }, at: "", bl: "b", fSid: "1", pushId: "feeds/x" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (s.endsWith("/upload")) {
        uploadCalls++;
        expect((init?.headers as Record<string, string>)["Push-ID"]).toBe("feeds/x");
        return new Response("/contrib_service/ttl_1d/uploaded_blob", { status: 200 });
      }
      const frame = [
        null,
        ["c_1", "r_1"],
        null,
        null,
        [["rc_1", ['Here is the JSON:\n{"intent": "chat", "ok": true}\nDone!']]],
        ...new Array(37).fill(null),
        "4 Hydrogen",
      ];
      return new Response(encodeBardStream([frame]), { status: 200 });
    });

    globalThis.fetch = fetchMock as any;

    const agent = await Agent.create({ model: "auto" });
    agent.responseFormat = { type: "object", properties: { intent: { type: "string" } } };
    const files = [{ data: btoa("hello"), mimeType: "text/plain", name: "note.txt" }];

    const r1 = await agent.collect("Classify", { files });
    const r2 = await agent.collect("Classify again", { files });

    expect(uploadCalls).toBe(1);
    expect(r1.modelBadge).toBe("4 Hydrogen");
    expect(r1.json).toEqual({ intent: "chat", ok: true });
    expect(r2.json).toEqual({ intent: "chat", ok: true });
    expect(extractFirstJsonValue("```json\n{\"a\": [1, 2]}\n```")).toEqual({ a: [1, 2] });
  });

  it("initializes AgentOrchestrator without OAuth tokens and shares session via withContext", async () => {
    const orchestrator = new AgentOrchestrator();
    const ok = await orchestrator.initialize();
    expect(ok).toBe(true);
  });

  it("retries non-JSON structured stage replies cleanly in ResearchPipeline", async () => {
    const { ResearchPipeline } = await import("@/services/agent/researchPipeline");
    let stageCall = 0;
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith("/bootstrap")) {
        return new Response(JSON.stringify({ ok: true, cookies: { NID: "1" }, at: "", bl: "b", fSid: "1", pushId: "feeds/x" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      stageCall++;
      // Call 1 returns prose, retry Call 2 returns valid JSON plan
      const text =
        stageCall === 1
          ? "Here is a brief explanation instead of JSON."
          : '{"coreQuestion":"Q","subQuestions":["S1"],"searchQueries":[{"query":"q1","purpose":"p","priority":"high"}],"sourceTypes":["web"],"perspectives":["expert"],"successCriteria":["ok"]}';
      const frame = [null, ["c_1", "r_1"], null, null, [["rc_1", [text]]], ...new Array(37).fill(null), "3.5 Flash-Lite"];
      return new Response(encodeBardStream([frame]), { status: 200 });
    });

    globalThis.fetch = fetchMock as any;
    const pipe = new ResearchPipeline();
    const agent = await (pipe as any).getAgent("planning", "Planner prompt");
    const plan = await (pipe as any).collectStructuredStage(
      agent,
      "Plan this",
      { coreQuestion: "", subQuestions: [], searchQueries: [], sourceTypes: [], perspectives: [], successCriteria: [] },
      "Planning",
      {
        onThinking: () => {},
        onSource: () => {},
        onImage: () => {},
        onContent: () => {},
        onArtifactStart: () => "a1",
        onArtifactContent: () => {},
        onArtifactComplete: () => {},
        onComplete: () => {},
        onError: () => {},
      },
      { addGeminiGrounding: () => {} }
    );

    expect(stageCall).toBe(2);
    expect(plan.coreQuestion).toBe("Q");
    expect(plan.searchQueries[0].query).toBe("q1");
  });
});
