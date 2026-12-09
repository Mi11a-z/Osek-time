"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { getLocalSnapshot, useLocalData } from "../../data/local-store";
import { sharedApiRequest } from "../../lib/shared-api";
import { AuthorAvatar } from "../posts/AuthorAvatar";
import { BackHeader } from "../ui/BackHeader";

type Person = { username: string; name: string; avatar: string | null };
type Message = { id: string; text: string; createdAt: string; own: boolean; read: boolean };
type Thread = { recipient: Person; messages: Message[]; hasMore: boolean; canSend: boolean; blockedByMe: boolean };
type Conversation = { recipient: Person; lastMessage: { text: string; own: boolean; createdAt: string } | null; unread: number };

function time(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function dayKey(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? `invalid:${value}` : `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  return new Intl.DateTimeFormat("ru-RU", options).format(date);
}

export function MessagesView({ username }: { username?: string }) {
  const { ready, profile } = useLocalData();
  return <MessagesContent key={`${profile.username}:${username ?? ""}`} ready={ready} viewer={profile.username} username={username} />;
}

function MessagesContent({ username, ready, viewer }: { username?: string; ready: boolean; viewer: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [thread, setThread] = useState<Thread | null>(null);
  const [older, setOlder] = useState<Message[]>([]);
  const [olderMore, setOlderMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportId, setReportId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef<{ text: string; id: string } | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const latestMessageId = thread?.messages.at(-1)?.id;
  useEffect(() => {
    if (!latestMessageId || !nearBottom.current) return;
    const frame = window.requestAnimationFrame(() => { const area = scrollArea.current; if (area) area.scrollTop = area.scrollHeight; });
    return () => window.cancelAnimationFrame(frame);
  }, [latestMessageId]);

  const refresh = useCallback(async () => {
    if (!viewer) return;
    const account = viewer;
    const target = username;
    try {
      const [list, nextThread] = await Promise.all([
        sharedApiRequest<{ conversations: Conversation[] }>("/api/messages"),
        target ? sharedApiRequest<Thread>(`/api/messages/${encodeURIComponent(target)}`) : Promise.resolve(null),
      ]);
      if (!mounted.current || getLocalSnapshot().profile.username !== account) return;
      setConversations(list.conversations); setThread(nextThread); setError("");
      if (nextThread && target && document.visibilityState === "visible" && nearBottom.current) {
        const unread = nextThread.messages.filter((message) => !message.own && !message.read).map((message) => message.id);
        if (unread.length) {
          await sharedApiRequest(`/api/messages/${encodeURIComponent(target)}/read`, { method: "POST", body: JSON.stringify({ ids: unread }) });
          if (mounted.current && getLocalSnapshot().profile.username === account) setConversations((current) => current.map((item) => item.recipient.username === target ? { ...item, unread: Math.max(0, item.unread - unread.length) } : item));
        }
      }
    } catch (cause) {
      if (mounted.current && getLocalSnapshot().profile.username === account) setError(cause instanceof Error ? cause.message : "Не удалось загрузить сообщения.");
    } finally { if (mounted.current && getLocalSnapshot().profile.username === account) setLoading(false); }
  }, [viewer, username]);

  useEffect(() => {
    if (!ready || !viewer) return;
    const start = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 5000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(start); clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [ready, viewer, refresh]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!username || !thread?.canSend || !draft.trim() || busy) return;
    const text = draft.trim();
    const token = pending.current?.text === text ? pending.current.id : crypto.randomUUID();
    pending.current = { text, id: token }; setBusy(true); setError("");
    try {
      await sharedApiRequest(`/api/messages/${encodeURIComponent(username)}`, { method: "POST", body: JSON.stringify({ text, clientId: token }) });
      pending.current = null; nearBottom.current = true; setDraft(""); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось отправить сообщение."); }
    finally { setBusy(false); }
  }

  async function loadOlder() {
    if (!username || busy) return;
    const all = [...older, ...(thread?.messages ?? [])];
    if (!all.length) return;
    setBusy(true);
    try {
      const result = await sharedApiRequest<Thread>(`/api/messages/${encodeURIComponent(username)}?before=${encodeURIComponent(all[0].id)}`);
      setOlder((current) => [...result.messages.filter((item) => !current.some((old) => old.id === item.id)), ...current]);
      setOlderMore(result.hasMore);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось загрузить предыдущие сообщения."); }
    finally { setBusy(false); }
  }

  async function setBlocked(blocked: boolean) {
    if (!username || busy) return;
    setBusy(true); setError("");
    try { await sharedApiRequest(`/api/messages/${encodeURIComponent(username)}/block`, { method: "POST", body: JSON.stringify({ blocked }) }); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось изменить блокировку."); }
    finally { setBusy(false); }
  }

  async function report(event: FormEvent) {
    event.preventDefault();
    if (!username || !reportId || !reason.trim() || busy) return;
    setBusy(true); setError("");
    try { await sharedApiRequest(`/api/messages/${encodeURIComponent(username)}/report`, { method: "POST", body: JSON.stringify({ messageId: reportId, reason }) }); setReportId(null); setReason(""); setNotice("Жалоба отправлена модераторам."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось отправить жалобу."); }
    finally { setBusy(false); }
  }

  const messages = [...older.filter((item) => !thread?.messages.some((recent) => recent.id === item.id)), ...(thread?.messages ?? [])];
  return <main className="mx-auto max-w-5xl px-4 py-6">
    <BackHeader prefix="pd" />
    <div className="mb-5 flex items-end justify-between gap-4"><div><h1 className="m-0 font-display text-3xl font-bold">Сообщения</h1><p className="mt-1 text-sm text-muted">Личные разговоры</p></div><Link href="/" className="text-sm text-muted hover:text-coral-deep">В ленту</Link></div>
    {!ready ? <p role="status" className="py-10 text-center text-muted">Загрузка…</p> : !viewer ? <div className="rounded-2xl border border-line bg-surface p-8 text-center"><p>Войдите, чтобы общаться с другими пользователями.</p><Link href="/profile" className="mt-3 inline-block font-semibold text-coral-deep">Войти</Link></div> : <>
      {error && <p role="alert" className="mb-4 rounded-xl bg-peach p-3 text-sm text-coral-deep">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-peach p-3 text-sm text-ink">{notice}</p>}
      <div className="grid h-[clamp(420px,70dvh,760px)] overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`${username ? "hidden md:block" : "block"} min-h-0 overflow-y-auto border-line md:border-r`} aria-label="Диалоги">
          <h2 className="border-b border-line px-5 py-4 text-sm font-bold">Диалоги</h2>
          {loading && !conversations.length ? <p className="p-5 text-sm text-muted">Загружаем…</p> : conversations.length === 0 ? <p className="p-5 text-sm text-muted">Здесь появятся ваши диалоги. Чтобы начать разговор, откройте профиль пользователя.</p> : <ul className="m-0 list-none p-2">{conversations.map((item) => <li key={item.recipient.username}><Link href={`/messages/${encodeURIComponent(item.recipient.username)}`} aria-current={item.recipient.username === username ? "page" : undefined} className="flex items-center gap-3 rounded-xl px-3 py-3 text-ink no-underline hover:bg-peach/40 aria-[current=page]:bg-peach"><AuthorAvatar author={item.recipient.name} src={item.recipient.avatar ?? undefined} className="size-11 shrink-0 rounded-full" /><span className="min-w-0 flex-1"><span className="block truncate font-bold">{item.recipient.name}</span><span className="block truncate text-sm text-muted">{item.lastMessage?.own ? "Вы: " : ""}{item.lastMessage?.text}</span></span>{item.unread > 0 && <span className="grid min-w-6 place-items-center rounded-full bg-coral px-1.5 text-xs font-bold text-on-coral" aria-label={`Непрочитанных: ${item.unread}`}>{item.unread}</span>}</Link></li>)}</ul>}
        </aside>
        <section className={`${username ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-col`} aria-label="Переписка">
          {!username ? <div className="m-auto p-8 text-center text-muted"><p className="font-display text-2xl text-ink">Ваши разговоры</p><p className="mt-2 text-sm">Выберите диалог или напишите пользователю из его профиля.</p></div> : !thread ? <p className="m-auto p-8 text-center text-muted">{loading ? "Открываем диалог…" : "Не удалось открыть диалог."}</p> : <>
            <header className="flex items-center gap-3 border-b border-line px-4 py-3"><Link href="/messages" className="mr-1 text-sm text-muted md:hidden">←</Link><AuthorAvatar author={thread.recipient.name} src={thread.recipient.avatar ?? undefined} className="size-10 rounded-full" /><Link href={`/user/${encodeURIComponent(thread.recipient.username)}`} className="min-w-0 flex-1 text-ink no-underline"><strong className="block truncate">{thread.recipient.name}</strong><span className="text-xs text-muted">@{thread.recipient.username}</span></Link><button type="button" disabled={busy} onClick={() => void setBlocked(!thread.blockedByMe)} className="rounded-full border border-line px-3 py-2 text-xs hover:border-coral disabled:opacity-50">{thread.blockedByMe ? "Разблокировать" : "Заблокировать"}</button></header>
            <div ref={scrollArea} onScroll={(event) => { const area = event.currentTarget; nearBottom.current = area.scrollHeight - area.scrollTop - area.clientHeight < 120; }} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-label="Сообщения" aria-live="polite">
              {(older.length ? olderMore : thread.hasMore) && <button type="button" disabled={busy} onClick={() => void loadOlder()} className="block w-full text-center text-sm text-coral-deep hover:underline">Загрузить предыдущие</button>}
              {!messages.length && <p className="py-12 text-center text-sm text-muted">Пока сообщений нет. Начните разговор!</p>}
              {messages.map((message, index) => {
                const isNewDay = index === 0 || dayKey(messages[index - 1].createdAt) !== dayKey(message.createdAt);
                const label = dayLabel(message.createdAt);
                return <Fragment key={message.id}>
                  {isNewDay && <div aria-label={`Дата: ${label}`} className="flex items-center gap-3 py-1 text-xs text-muted"><span aria-hidden="true" className="h-px flex-1 bg-line" /><time dateTime={message.createdAt} className="rounded-full border border-line bg-surface px-3 py-1">{label}</time><span aria-hidden="true" className="h-px flex-1 bg-line" /></div>}
                  <div className={`flex ${message.own ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.own ? "bg-peach text-ink" : "border border-line bg-paper text-ink"}`}><p className="m-0 whitespace-pre-wrap break-words text-sm">{message.text}</p><div className="mt-2 flex flex-wrap items-center justify-end gap-3 text-xs text-muted"><time dateTime={message.createdAt}>{time(message.createdAt)}</time>{message.own && <span>{message.read ? "Прочитано" : "Отправлено"}</span>}{!message.own && <button type="button" onClick={() => { setReportId(message.id); setReason(""); setNotice(""); }} className="hover:text-coral-deep">Пожаловаться</button>}</div></div></div>
                </Fragment>;
              })}
            </div>
            {reportId && <form onSubmit={report} className="grid gap-2 border-t border-line p-4"><label htmlFor="message-report" className="text-sm font-semibold">Причина жалобы</label><p className="m-0 text-xs text-muted">Модераторы увидят выбранное сообщение и причину жалобы.</p><textarea id="message-report" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} className="rounded-xl border border-line bg-surface p-3 text-ink" /><div className="flex gap-3"><button disabled={busy || !reason.trim()} className="rounded-full bg-coral px-4 py-2 text-sm font-bold text-on-coral disabled:opacity-50">Отправить жалобу</button><button type="button" onClick={() => setReportId(null)} className="text-sm text-muted">Отмена</button></div></form>}
            <form onSubmit={send} className="border-t border-line p-4"><div className="flex items-end gap-2"><textarea value={draft} onChange={(event) => { setDraft(event.target.value); if (pending.current?.text !== event.target.value.trim()) pending.current = null; }} maxLength={2000} rows={2} disabled={!thread.canSend || busy} aria-label="Текст сообщения" placeholder={thread.blockedByMe ? "Вы заблокировали пользователя" : !thread.canSend ? "Отправка сообщений недоступна" : "Напишите сообщение…"} className="min-w-0 flex-1 resize-y rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink disabled:opacity-60" /><button disabled={!thread.canSend || busy || !draft.trim()} className="rounded-xl bg-coral px-4 py-3 text-sm font-bold text-on-coral disabled:opacity-50">{busy ? "…" : "Отправить"}</button></div><p className="mb-0 mt-1 text-right text-xs text-muted">{draft.length}/2000</p></form>
          </>}
        </section>
      </div>
    </>}
  </main>;
}
