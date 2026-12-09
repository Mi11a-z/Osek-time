export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function publicOrigin(): string {
  const raw = process.env.APP_PUBLIC_URL;
  if (!raw) throw new ApiError(503, "Владелец ещё не настроил HTTPS-адрес API.");
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new ApiError(503, "Для входа необходим HTTPS-адрес API.");
  }
  return url.origin;
}

function allowedOrigin(origin: string | null): boolean {
  if (!origin || origin === "null") return false;
  const configured = process.env.APP_ALLOWED_ORIGINS?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
  try {
    const url = new URL(origin);
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return (url.protocol === "https:" || local) && url.origin === origin &&
      (origin === publicOrigin() || configured.includes(origin));
  } catch { return false; }
}

export function requireHttps(request: Request) {
  const origin = publicOrigin();
  const url = new URL(request.url);
  if (url.protocol === "https:" && url.origin === origin) return;
  // Trust ONLY behind Tailscale Serve with the documented loopback-only listener.
  if (request.headers.get("x-forwarded-proto") === "https" && request.headers.get("host") === new URL(origin).host) return;
  throw new ApiError(400, "Откройте сайт через защищённый HTTPS-адрес Tailscale.");
}

export function requireMutation(request: Request) {
  requireHttps(request);
  const origin = request.headers.get("origin");
  // Same-origin GET requests may omit Origin. They still need the custom
  // header, which browsers require CORS preflight approval to send cross-site.
  if (!allowedOrigin(origin) && !(origin === null && request.method === "GET")) {
    throw new ApiError(403, `Адрес «${origin ?? "не передан"}» не разрешён. Откройте «${publicOrigin()}».`);
  }
  if (request.headers.get("x-osek-request") !== "1") throw new ApiError(403, "Запрос не прошёл проверку защиты. Обновите страницу и повторите попытку.");
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new ApiError(415, "Ожидается JSON.");
  }
}

function corsHeaders(request: Request) {
  const headers = new Headers({ Vary: "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  const origin = request.headers.get("origin");
  if (allowedOrigin(origin)) {
    headers.set("Access-Control-Allow-Origin", origin!);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, X-Osek-Request");
  }
  return headers;
}

export function apiJson(request: Request, body: unknown, status = 200): Response {
  const headers = corsHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers });
}

export function apiOptions(request: Request): Response {
  return new Response(null, { status: allowedOrigin(request.headers.get("origin")) ? 204 : 403, headers: corsHeaders(request) });
}

export function apiError(request: Request, error: unknown, fallback = "Не удалось выполнить запрос. Попробуйте позже.") {
  if (error instanceof ApiError) return apiJson(request, { error: error.message }, error.status);
  if (error instanceof SyntaxError) return apiJson(request, { error: "Некорректный JSON." }, 400);
  if (error instanceof Error && error.message === "AUTH_BUSY") return apiJson(request, { error: "Сервис занят. Повторите попытку чуть позже." }, 429);
  // Do not log credentials, tokens or database connection details.
    console.error(
    "[API internal error]",
    error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error"
  );
 
  return apiJson(request, { error: fallback }, 503);
}

export async function readJson(request: Request, limit = 16_384): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > limit) throw new ApiError(413, "Запрос слишком большой.");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "Нет данных запроса.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new ApiError(413, "Запрос слишком большой."); }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validUsername(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9_.]{3,20}$/i.test(value);
}

