export function sharedApiUrl(path: string): string {
  const configuredBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (configuredBase) {
    const url = new URL(configuredBase);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("Для входа и работы с API настройте HTTPS-адрес Tailscale. Обычный HTTP не поддерживается.");
    }
  }
  return `${configuredBase ?? ""}${path}`;
}

export class SharedApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function sharedApiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(sharedApiUrl(path), {
    ...init,
    cache: "no-store",
    credentials: "include",
    redirect: "error",
    headers: { "Content-Type": "application/json", "X-Osek-Request": "1", ...init?.headers },
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
      ? result.error
      : "Не удалось связаться с общей базой.";
    if (response.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("osek-session-expired"));
    throw new SharedApiError(response.status, message);
  }
  return result as T;
}
