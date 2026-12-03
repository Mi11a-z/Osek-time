export const SEARCH_HISTORY_KEY = "osek-search-history-v1";
export const MAX_SEARCH_HISTORY = 6;

export function parseSearchHistory(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0 && item.length <= 100).slice(0, MAX_SEARCH_HISTORY);
  } catch { return []; }
}

export function addSearchHistory(history: string[], query: string): string[] {
  const value = query.trim().slice(0, 100);
  if (!value) return history;
  return [value, ...history.filter((item) => item.toLocaleLowerCase("ru") !== value.toLocaleLowerCase("ru"))].slice(0, MAX_SEARCH_HISTORY);
}
