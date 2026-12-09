"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocalData } from "../../data/local-store";
import { matchesCitySearch, normalizeCity } from "../../data/city-search";
import { addSearchHistory, parseSearchHistory, type SearchHistoryEntry } from "../../data/search-history";
import { useModeration } from "../../moderation";
import { sharedApiRequest } from "../../lib/shared-api";
import { AuthorAvatar } from "../posts/AuthorAvatar";
import { Icon } from "../ui/Icon";
import type { PublicUser } from "../../data/public-user";

type Suggestion = { key: string; kind: "user" | "city" | "post" | "tag" | "history"; label: string; detail?: string; avatar?: string; href?: string; value?: string; username?: string; postId?: number };
type Props = { className: string; value: string; onChange: (value: string) => void; cities: string[]; onCitySelect: (city: string) => void };
const readHistory = async () => {
  const result = await sharedApiRequest<{ searchHistory: SearchHistoryEntry[] }>("/api/preferences");
  return parseSearchHistory(JSON.stringify(result.searchHistory));
};

export function SearchSuggestions({ className, value, onChange, cities, onCitySelect }: Props) {
  const local = useLocalData();
  const moderation = useModeration();
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [userResults, setUserResults] = useState<{ query: string; users: PublicUser[]; failed?: boolean } | null>(null);
  const query = value.trim().replace(/^[@#]/, "").toLocaleLowerCase("ru");
  const searchUsers = Boolean(query) && !value.trim().startsWith("#");
  useEffect(() => {
    if (!searchUsers) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void sharedApiRequest<{ users: PublicUser[] }>(`/api/users?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(({ users }) => { if (!controller.signal.aborted) setUserResults({ query, users }); })
        .catch(() => { if (!controller.signal.aborted) setUserResults({ query, users: [], failed: true }); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, searchUsers]);
  const ownBlocked = moderation.blocked.includes(local.profile.username) || moderation.blocked.includes(local.profile.name);
  const visiblePosts = local.ready && moderation.ready ? local.posts.filter((post) => !moderation.removed.includes(post.id) && !(post.isOwn && ownBlocked) && !(post.named && (moderation.blocked.includes(post.author) || moderation.blocked.includes(post.authorUsername ?? "")))) : [];
  const accounts = new Map<string, Suggestion>();
  const tags = new Map<string, number>();
  const uniqueCities = [...new Map(cities.map((city) => city.trim()).filter(Boolean).map((city) => [normalizeCity(city), city])).values()];
  if (local.ready && moderation.ready && local.profile.username && !ownBlocked) accounts.set(local.profile.username.toLowerCase(), { key: `user:${local.profile.username}`, kind: "user", username: local.profile.username, label: `@${local.profile.username}`, detail: local.profile.name, avatar: local.avatar ?? undefined, href: "/profile" });
  for (const post of visiblePosts) {
    if (post.named && !post.isOwn && post.authorUsername) {
      const username = post.authorUsername;
      accounts.set(username.toLowerCase(), { key: `user:${username}`, kind: "user", username, label: `@${username}`, detail: post.author, avatar: post.avatar, href: `/user/${encodeURIComponent(username)}` });
    }
    const postTags = new Set(`${post.text} ${post.question ?? ""}`.toLowerCase().match(/#[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*/gu) ?? []);
    for (const tag of postTags) tags.set(tag, (tags.get(tag) ?? 0) + 1);
  }
  if (userResults?.query === query) for (const user of userResults.users) {
    if (moderation.blocked.some((name) => name.toLowerCase() === user.username.toLowerCase())) continue;
    accounts.set(user.username.toLowerCase(), { key: `user:${user.username}`, kind: "user", username: user.username, label: `@${user.username}`, detail: user.displayName || user.username, avatar: user.avatar ?? undefined, href: user.username.toLowerCase() === local.profile.username.toLowerCase() ? "/profile" : `/user/${encodeURIComponent(user.username)}` });
  }
  const raw = value.trim();
  const searching = Boolean(query) || raw.startsWith("#");
  const groups: { label: string; items: Suggestion[] }[] = searching ? [
    { label: "Люди", items: raw.startsWith("#") || userResults?.query !== query ? [] : userResults.users.flatMap((user) => { const item = accounts.get(user.username.toLowerCase()); return item ? [item] : []; }) },
    { label: "Города", items: raw.startsWith("@") ? [] : uniqueCities.filter((city) => matchesCitySearch(city, query)).slice(0, 4).map((city) => ({ key: `city:${normalizeCity(city)}`, kind: "city", label: city, detail: "Публикации города", value: city })) },
    { label: "Публикации", items: raw.startsWith("@") ? [] : visiblePosts.filter((post) => `${post.text} ${post.question ?? ""}`.toLocaleLowerCase("ru").includes(raw.toLocaleLowerCase("ru"))).slice(0, 4).map((post) => ({ key: `post:${post.id}`, kind: "post", postId: post.id, label: post.text.trim() || post.question?.trim() || "Публикация", detail: `${!post.named ? "Аноним" : post.author} · ${post.city}`, href: `/post/${post.id}` })) },
    { label: "Хэштеги", items: raw.startsWith("@") ? [] : [...tags].filter(([tag]) => query ? tag.slice(1).startsWith(query) : raw.startsWith("#")).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tag, count]) => ({ key: `tag:${tag}`, kind: "tag", label: tag, detail: `Публикаций: ${count}`, value: tag })) },
  ] : [{ label: "Недавние", items: history.flatMap((item): Suggestion[] => {
    if (item.kind === "query") return [{ key: `history:query:${item.value}`, kind: "history", label: item.value, value: item.value }];
    if (item.kind === "tag") return [{ key: `history:tag:${item.value}`, kind: "tag", label: item.value, detail: "Хэштег", value: item.value }];
    if (item.kind === "city") return [{ key: `history:city:${item.value}`, kind: "city", label: item.value, detail: "Город", value: item.value }];
    if (item.kind === "post") {
      const post = visiblePosts.find((entry) => entry.id === item.id);
      return post ? [{ key: `history:post:${item.id}`, kind: "post", postId: post.id, label: post.text.trim() || post.question?.trim() || "Публикация", detail: `${!post.named ? "Аноним" : post.author} · ${post.city}`, href: `/post/${post.id}` }] : [];
    }
    if (moderation.blocked.some((name) => name.toLowerCase() === item.username)) return [];
    const account = accounts.get(item.username);
    return [{ key: `history:user:${item.username}`, kind: "user", username: item.username, label: `@${item.username}`, detail: account?.detail ?? "Профиль", avatar: account?.avatar, href: item.username === local.profile.username.toLowerCase() ? "/profile" : `/user/${encodeURIComponent(item.username)}` }];
  }) }];
  const items = groups.flatMap((group) => group.items);
  const expanded = open && (searching || history.length > 0);

  function remember(entry: SearchHistoryEntry) {
    const next = addSearchHistory(history, entry);
    setHistory(next);
    void sharedApiRequest("/api/preferences", { method: "PATCH", body: JSON.stringify({ searchHistory: next }) }).catch(() => undefined);
  }
  function select(item: Suggestion) {
    if (item.kind === "user" && item.username) remember({ kind: "user", username: item.username });
    else if (item.kind === "city" && item.value) remember({ kind: "city", value: item.value });
    else if (item.kind === "tag" && item.value) remember({ kind: "tag", value: item.value });
    else if (item.kind === "post" && item.postId) remember({ kind: "post", id: item.postId });
    else { const saved = item.kind === "history" ? item.value! : raw; if (saved) remember({ kind: "query", value: saved }); }
    setOpen(false); setActive(-1);
    if (item.kind === "city") { onChange(""); onCitySelect(item.value!); }
    else if (item.href) router.push(item.href);
    else if (item.value) onChange(item.value);
  }
  function clearHistory() {
    setHistory([]); setActive(-1);
    void sharedApiRequest("/api/preferences", { method: "PATCH", body: JSON.stringify({ searchHistory: [] }) }).catch(() => undefined);
  }

  return <div className={`relative ${className}`} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <Icon name="search" className="size-[23px] shrink-0" />
    <input type="search" role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded ? id : undefined} aria-activedescendant={expanded && active >= 0 && active < items.length ? `${id}-${active}` : undefined}
      aria-label="Поиск публикаций, пользователей, городов и хэштегов" autoComplete="off" value={value} maxLength={100}
      placeholder="Посты, люди, города, #хэштеги…" className="w-full min-w-0 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-muted max-[480px]:text-sm"
      onFocus={() => { setOpen(true); void readHistory().then(setHistory).catch(() => setHistory([])); }}
      onChange={(event) => { onChange(event.target.value); setActive(-1); setOpen(true); }}
      onKeyDown={(event) => {
        if (event.key === "Escape") { setOpen(false); setActive(-1); }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); setActive((index) => !items.length ? -1 : index < 0 ? (event.key === "ArrowDown" ? 0 : items.length - 1) : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length); }
        if (event.key === "Enter") { event.preventDefault(); if (expanded && items[active]) select(items[active]); else { if (raw) remember({ kind: "query", value: raw }); setOpen(false); setActive(-1); } }
      }} />
    {expanded && <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[min(480px,60dvh)] overflow-y-auto rounded-[var(--radii-panel)] border border-line bg-surface shadow-xl">
      {!searching && <div className="flex items-center justify-between px-4 pt-3"><span className="text-xs font-semibold text-muted">История аккаунта</span><button type="button" onClick={clearHistory} className="text-xs text-coral-deep hover:underline">Очистить</button></div>}
      <ul id={id} role="listbox" aria-label="Подсказки поиска" className="m-0 list-none p-0">
        {groups.filter((group) => group.items.length > 0).map((group) => <li key={group.label} role="presentation">
          <div className="px-4 pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-muted">{group.label}</div>
          <ul role="group" aria-label={group.label} className="m-0 list-none p-0">{group.items.map((item) => {
            const index = items.indexOf(item);
            return <li key={item.key} id={`${id}-${index}`} role="option" aria-selected={index === active} onMouseDown={(event) => event.preventDefault()} onClick={() => select(item)} onMouseMove={() => setActive(index)} className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 ${index === active ? "bg-peach" : "hover:bg-peach/40"}`}>
              {item.kind === "user" ? <AuthorAvatar author={item.label.slice(1)} src={item.avatar} className="size-10 shrink-0 rounded-full object-cover" /> : <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-peach font-bold text-coral-deep">{item.kind === "tag" ? "#" : item.kind === "city" ? "⌖" : item.kind === "post" ? "✎" : "↶"}</span>}
              <span className="min-w-0"><span className="block truncate font-semibold">{item.label}</span>{item.detail && <span className="block truncate text-sm text-muted">{item.detail}</span>}</span>
            </li>;
          })}</ul>
        </li>)}
      </ul>
      {searchUsers && userResults?.query !== query && <p role="status" className="m-0 px-4 py-3 text-sm text-muted">Ищем пользователей…</p>}
      {searchUsers && userResults?.query === query && userResults.failed && <p role="status" className="m-0 px-4 py-3 text-sm text-muted">Не удалось загрузить пользователей. Попробуйте ещё раз.</p>}
      {searching && !items.length && (!searchUsers || userResults?.query === query) && !(searchUsers && userResults?.failed) && <p role="status" className="m-0 px-4 py-5 text-sm text-muted">Ничего не найдено. Попробуйте другой запрос.</p>}
      {searching && <p className="m-0 border-t border-line px-4 py-3 text-xs text-muted">Пользователи ищутся по всем аккаунтам, публикации и хэштеги — среди загруженных постов.</p>}
    </div>}
  </div>;
}
