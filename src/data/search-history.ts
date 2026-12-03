export const SEARCH_HISTORY_KEY = "osek-search-history-v1";
export const MAX_SEARCH_HISTORY = 6;
export type SearchHistoryEntry = { kind: "query"; value: string } | { kind: "user"; username: string } | { kind: "tag"; value: string } | { kind: "city"; value: string } | { kind: "post"; id: number };

function normalizeEntry(item: unknown): SearchHistoryEntry | null {
  if (typeof item === "string") return item.trim() && item.length <= 100 ? { kind: "query", value: item.trim() } : null;
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const entry = item as Record<string, unknown>;
  if (entry.kind === "user" && typeof entry.username === "string" && /^[a-z0-9_.]{3,20}$/i.test(entry.username)) return { kind: "user", username: entry.username.toLowerCase() };
  if (entry.kind === "post" && typeof entry.id === "number" && Number.isSafeInteger(entry.id) && entry.id > 0) return { kind: "post", id: entry.id };
  if (typeof entry.value !== "string" || !entry.value.trim() || entry.value.length > 100) return null;
  const value = entry.value.trim();
  if (entry.kind === "query" || entry.kind === "city") return { kind: entry.kind, value };
  if (entry.kind === "tag" && /^#[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*$/u.test(value)) return { kind: "tag", value: value.toLocaleLowerCase("ru") };
  return null;
}

export function parseSearchHistory(raw: string | null): SearchHistoryEntry[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.flatMap((item: unknown) => { const entry = normalizeEntry(item); return entry ? [entry] : []; }).slice(0, MAX_SEARCH_HISTORY);
  } catch { return []; }
}

export function addSearchHistory(history: SearchHistoryEntry[], entry: SearchHistoryEntry): SearchHistoryEntry[] {
  const next = normalizeEntry(entry);
  if (!next) return history;
  const key = (item: SearchHistoryEntry) => item.kind === "user" ? `user:${item.username.toLowerCase()}` : item.kind === "post" ? `post:${item.id}` : `${item.kind}:${item.value.toLocaleLowerCase("ru")}`;
  return [next, ...history.filter((item) => key(item) !== key(next))].slice(0, MAX_SEARCH_HISTORY);
}
