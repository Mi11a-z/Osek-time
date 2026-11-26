export function sharedApiUrl(path: string): string {
  const configuredBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
  return `${configuredBase ?? ""}${path}`;
}

export async function sharedApiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(sharedApiUrl(path), {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
      ? result.error
      : "Не удалось связаться с общей базой.";
    throw new Error(message);
  }
  return result as T;
}
