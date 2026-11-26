const localOrigins = ["http://localhost:3000", "http://localhost:3001"];

function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  const configured = process.env.APP_ALLOWED_ORIGINS?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
  return [...localOrigins, ...configured].includes(origin) ? origin : null;
}

export function apiJson(request: Request, body: unknown, status = 200): Response {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", Vary: "Origin" });
  const origin = allowedOrigin(request.headers.get("origin"));
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function apiOptions(request: Request): Response {
  const headers = new Headers({ Vary: "Origin" });
  const origin = allowedOrigin(request.headers.get("origin"));
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "600");
  }
  return new Response(null, { status: 204, headers });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validUsername(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9_.]{3,20}$/i.test(value);
}
