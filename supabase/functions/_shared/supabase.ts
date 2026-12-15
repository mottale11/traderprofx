const allowedRequestHeaders =
  "authorization, apikey, x-client-info, content-type, x-idempotency-key, x-settlement-secret";

export function corsHeadersFor(req: Request): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": allowedRequestHeaders,
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  const origin = req.headers.get("Origin");
  if (!origin) return headers;

  const rawAllowedOrigins = Deno.env.get("ALLOWED_APP_ORIGINS")?.trim();
  const appUrl = Deno.env.get("APP_URL")?.trim();

  // Enforce an explicit origin allowlist when ALLOWED_APP_ORIGINS is configured;
  // otherwise echo the request origin so local dev ports and hosted previews work.
  if (rawAllowedOrigins) {
    const allowedOrigins = new Set([
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ]);
    if (appUrl) {
      try {
        allowedOrigins.add(new URL(appUrl).origin);
      } catch {
        // Ignore malformed APP_URL values.
      }
    }
    for (const value of rawAllowedOrigins.split(",")) {
      const candidate = value.trim();
      if (!candidate) continue;
      try {
        allowedOrigins.add(new URL(candidate).origin);
      } catch {
        // Ignore malformed origin entries.
      }
    }
    if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  } else {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function json(data: unknown, status = 200, req?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...(req ? corsHeadersFor(req) : {}),
      "Content-Type": "application/json",
    },
  });
}
