import https from "node:https";

const GEMINI_ORIGIN = "https://gemini.google.com";
const UPLOAD_ORIGIN = "https://push.clients6.google.com";
const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";

const DEFAULT_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") || "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, apikey, x-client-info, Content-Type, X-Gemini-Cookies, X-Goog-Ext-525001261-Jspb, X-Goog-Ext-73010989-Jspb, Push-ID, X-Tenant-Id, X-Client-Pctx",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...DEFAULT_CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function parseSetCookies(
  setCookieHeaders: string[] | string | undefined,
  jar: Record<string, string> = {}
): Record<string, string> {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  for (const sc of list) {
    const first = String(sc).split(";")[0];
    const eq = first.indexOf("=");
    if (eq > 0) {
      jar[first.slice(0, eq).trim()] = first.slice(eq + 1).trim();
    }
  }
  return jar;
}

function parseCookieString(raw: string | null | undefined): Record<string, string> {
  const jar: Record<string, string> = {};
  if (!raw) return jar;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      jar[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
    }
  }
  return jar;
}

function serializeCookieJar(jar: Record<string, string>): string {
  return Object.entries(jar)
    .filter(([k, v]) => k && v !== undefined)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

function isBotOrAuthGate(location: string | null | undefined): boolean {
  if (!location) return false;
  return (
    location.includes("/sorry/") ||
    location.includes("google.com/sorry") ||
    location.includes("consent.google.com") ||
    location.includes("accounts.google.com/ServiceLogin")
  );
}

function httpsRequestOnce(
  targetUrl: string,
  options: { method?: string; headers?: Record<string, string>; body?: Uint8Array | null; signal?: AbortSignal } = {}
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; stream: ReadableStream<Uint8Array>; destroy: () => void }> {
  const { method = "GET", headers = {}, body = null, signal } = options;
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const reqHeaders: Record<string, string> = { ...headers };
    if (body && body.byteLength) {
      reqHeaders["Content-Length"] = String(body.byteLength);
    }

    const req = https.request(
      {
        hostname: u.hostname,
        port: Number(u.port) || 443,
        path: u.pathname + u.search,
        method,
        headers: reqHeaders,
        maxHeaderSize: 65536, // /app returns ~30KB headers (exceeds 16KB HTTP defaults)
      },
      (res) => {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            res.on("data", (chunk: any) => {
              controller.enqueue(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
            });
            res.on("end", () => controller.close());
            res.on("error", (err: Error) => controller.error(err));
          },
          cancel() {
            req.destroy();
          },
        });
        resolve({
          status: res.statusCode || 502,
          headers: res.headers as Record<string, string | string[] | undefined>,
          stream,
          destroy: () => req.destroy(),
        });
      }
    );

    const onAbort = () => {
      req.destroy(new Error("Request aborted"));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        reject(new Error("Request aborted"));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    req.on("error", (err: Error) => {
      if (signal) signal.removeEventListener("abort", onAbort);
      reject(err);
    });
    if (body && body.byteLength) req.write(body);
    req.end();
  });
}

async function fetchAppWithSafeRedirects(initialCookieHeader: string) {
  let currentUrl = `${GEMINI_ORIGIN}/app`;
  const jar = parseCookieString(initialCookieHeader);

  for (let hop = 0; hop < 5; hop++) {
    const cookieStr = serializeCookieJar(jar);
    const upstream = await httpsRequestOnce(currentUrl, {
      method: "GET",
      headers: {
        "User-Agent": DEFAULT_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        ...(cookieStr ? { Cookie: cookieStr } : {}),
      },
    });

    parseSetCookies(upstream.headers["set-cookie"], jar);

    const status = upstream.status || 502;
    const locHeader = upstream.headers.location;
    const loc = Array.isArray(locHeader) ? locHeader[0] : locHeader;
    if (status >= 300 && status < 400 && loc) {
      await upstream.stream.cancel().catch(() => {});
      const nextUrl = new URL(loc, currentUrl).toString();
      if (isBotOrAuthGate(nextUrl)) {
        return {
          blocked: true,
          status,
          blockedUrl: nextUrl,
          jar,
          html: "",
        };
      }
      currentUrl = nextUrl;
      continue;
    }

    const html = await new Response(upstream.stream).text();
    return {
      blocked: isBotOrAuthGate(currentUrl),
      status,
      url: currentUrl,
      jar,
      html,
    };
  }

  return {
    blocked: true,
    status: 508,
    blockedUrl: currentUrl,
    jar,
    html: "",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: DEFAULT_CORS_HEADERS });
  }

  const parsedUrl = new URL(req.url);
  let subPath = parsedUrl.pathname.replace(/^\/functions\/v1/, "");
  if (subPath.startsWith("/gemini-web")) {
    subPath = subPath.slice("/gemini-web".length);
  }
  subPath = subPath || "/";

  if (subPath === "/" || subPath === "/health") {
    return jsonResponse(200, { ok: true, service: "o5-fetch-gemini-web-supabase-proxy" });
  }

  const incomingCookies =
    req.headers.get("x-gemini-cookies") ||
    Deno.env.get("GEMINI_WEB_COOKIES") ||
    "";

  try {
    if (subPath === "/bootstrap" && req.method === "GET") {
      const result = await fetchAppWithSafeRedirects(incomingCookies);
      if (result.blocked) {
        return jsonResponse(503, {
          ok: false,
          code: "UPSTREAM_BOT_GATE",
          error:
            "Gemini Web upstream redirected this proxy IP to Google's anti-bot or sign-in gate. Provide browser cookies or use ANTIGRAVITY.",
          upstreamStatus: result.status,
          blockedUrl: result.blockedUrl,
        });
      }

      const html = result.html || "";
      const at = html.match(/"SNlM0e"\s*:\s*"([^"]+)"/)?.[1] || "";
      const bl = html.match(/"cfb2h"\s*:\s*"([^"]+)"/)?.[1] || "boq_gemini-web-uiserver_20261204.08_p0";
      const fSid = html.match(/"FdrFJe"\s*:\s*"([^"]+)"/)?.[1] || "";
      const pushId = html.match(/"(?:push_id|q63d5c)"\s*:\s*"([^"]+)"/)?.[1] || "feeds/mcudyrk2a4khkz";

      return jsonResponse(result.status >= 200 && result.status < 300 ? 200 : result.status, {
        ok: result.status >= 200 && result.status < 300,
        status: result.status,
        cookies: result.jar,
        at,
        bl,
        fSid,
        pushId,
      });
    }

    if (subPath === "/stream" && req.method === "POST") {
      const body = new Uint8Array(await req.arrayBuffer());
      const targetUrl = `${GEMINI_ORIGIN}/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate${parsedUrl.search}`;
      const headers: Record<string, string> = {
        "User-Agent": DEFAULT_UA,
        Origin: GEMINI_ORIGIN,
        Referer: `${GEMINI_ORIGIN}/`,
        "X-Same-Domain": "1",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      };

      for (const k of ["x-goog-ext-525001261-jspb", "x-goog-ext-73010989-jspb"]) {
        const val = req.headers.get(k);
        if (val) headers[k] = val;
      }
      if (incomingCookies) headers.Cookie = incomingCookies;

      const upRes = await httpsRequestOnce(targetUrl, {
        method: "POST",
        headers,
        body,
        signal: req.signal,
      });

      const ctRaw = upRes.headers["content-type"];
      const ct = (Array.isArray(ctRaw) ? ctRaw[0] : ctRaw) || "text/plain; charset=utf-8";
      return new Response(upRes.stream, {
        status: upRes.status || 502,
        headers: {
          ...DEFAULT_CORS_HEADERS,
          "Content-Type": ct,
          "Cache-Control": "no-cache",
        },
      });
    }

    if (subPath === "/upload" && req.method === "POST") {
      const body = new Uint8Array(await req.arrayBuffer());
      const headers: Record<string, string> = {
        "User-Agent": DEFAULT_UA,
        Origin: GEMINI_ORIGIN,
        Referer: `${GEMINI_ORIGIN}/`,
      };

      for (const k of ["content-type", "push-id", "x-tenant-id", "x-client-pctx"]) {
        const val = req.headers.get(k);
        if (val) headers[k] = val;
      }
      if (incomingCookies) headers.Cookie = incomingCookies;

      const upRes = await httpsRequestOnce(`${UPLOAD_ORIGIN}/upload/`, {
        method: "POST",
        headers,
        body,
        signal: req.signal,
      });

      const ctRaw = upRes.headers["content-type"];
      const ct = (Array.isArray(ctRaw) ? ctRaw[0] : ctRaw) || "text/plain; charset=utf-8";
      return new Response(upRes.stream, {
        status: upRes.status || 502,
        headers: {
          ...DEFAULT_CORS_HEADERS,
          "Content-Type": ct,
        },
      });
    }

    return jsonResponse(404, { ok: false, error: `Unknown route: ${parsedUrl.pathname}` });
  } catch (err) {
    return jsonResponse(500, {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});
