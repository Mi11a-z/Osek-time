"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocalData, type LocalComment } from "../data/local-store";
import { useModeration } from "../moderation";
import { AuthorAvatar } from "./posts/AuthorAvatar";
import { renderTextWithHashtags } from "../hashtag";
import { WaitingForServer } from "./ui/WaitingForServer";

type CommentsProps = {
  postId: number;
  comments: LocalComment[];
  onAdd: (text: string, isAnonymous: boolean, parentId?: string) => boolean | void | Promise<boolean | void>;
  onDelete: (index: number) => boolean | void | Promise<boolean | void>;
  onEdit: (commentId: string, text: string) => boolean | void | Promise<boolean | void>;
  variant: "feed" | "detail";
  error?: string | null;
};

const styles = {
  feed: {
    panel: "flex flex-col [gap:var(--comments-gap)] [margin-top:var(--comments-top)] [padding-top:var(--comments-padding-top)] [border-top:var(--borders-thin)_solid_var(--line)]",
    form: "mt-1 flex [gap:var(--comments-form-gap)]",
    input: "min-w-0 flex-1 [padding:var(--comments-input-padding)] [border-radius:var(--radii-button)] [border:var(--borders-thin)_solid_var(--line)] bg-surface text-ink [font-size:var(--font-sizes-label)]",
    submit: "cursor-pointer bg-coral text-on-coral [padding:var(--comments-button-padding)] [border-radius:var(--radii-button)] [font-weight:var(--font-weights-bold)] [font-size:var(--font-sizes-label)]",
    list: "m-0 flex list-none flex-col overflow-y-auto p-0 [gap:var(--comments-list-gap)] [max-height:var(--comments-list-max-height)]",
    item: "flex min-w-0 flex-wrap items-center gap-2 [overflow-wrap:anywhere] [background:var(--colors-comment-surface)] [padding:var(--comments-item-padding)] [border-radius:var(--radii-small)] [font-size:var(--font-sizes-label)]",
    author: "mr-2 [font-weight:var(--font-weights-bold)]",
    text: "",
    remove: "cursor-pointer border-0 bg-transparent px-[6px] py-[2px] text-muted [font-size:var(--font-sizes-meta)]",
    empty: "text-muted [font-size:var(--font-sizes-label)]",
  },
  detail: {
    panel: "mt-7",
    form: "mb-[18px] flex gap-[10px]",
    input: "min-w-0 flex-1 px-4 py-3 [border:var(--borders-thin)_solid_var(--line)] [border-radius:var(--radii-input)] bg-surface text-ink [font-size:var(--font-sizes-input)] outline-none focus:border-coral",
    submit: "cursor-pointer border-0 bg-coral px-[22px] py-3 text-on-coral [border-radius:var(--radii-input)] [font-weight:var(--font-weights-bold)]",
    list: "m-0 grid list-none gap-[10px] p-0",
    item: "flex flex-wrap items-center gap-2 bg-surface px-4 py-3 [border:var(--borders-thin)_solid_var(--line)] [border-radius:var(--radii-input)]",
    author: "[font-weight:var(--font-weights-bold)]",
    text: "min-w-0 flex-1 [overflow-wrap:anywhere]",
    remove: "cursor-pointer border-0 bg-transparent text-muted",
    empty: "py-[30px] text-center text-muted",
  },
};

export function Comments({ postId, comments, onAdd, onDelete, onEdit, variant, error }: CommentsProps) {
  const [input, setInput] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [replyId, setReplyId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [actionError, setActionError] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const { profile, ready } = useLocalData();
  const moderation = useModeration();
  const canSeeAnonymousAuthor = moderation.ready && (moderation.role === "admin" || moderation.role === "moderator");
  const canComment = ready && /^[a-z0-9_.]{3,20}$/i.test(profile.username);
  const isDetail = variant === "detail";
  const classes = styles[variant];
  const replyTarget = comments.find((comment) => comment.id === replyId);
  const ids = comments.map((comment) => comment.id).join("|");
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const closeMenus = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-comment-menu]")) setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", closeMenus);
    return () => document.removeEventListener("pointerdown", closeMenus);
  }, []);

  function relativeTime(timestamp: number) {
    const elapsed = Math.max(0, Date.now() - timestamp);
    const minutes = Math.floor(elapsed / 60_000);
    const relative = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
    if (minutes < 1) return "только что";
    if (minutes < 60) return relative.format(-minutes, "minute");
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return relative.format(-hours, "hour");
    const days = Math.floor(hours / 24);
    if (days < 30) return relative.format(-days, "day");
    const months = Math.floor(days / 30);
    if (months < 12) return relative.format(-months, "month");
    return relative.format(-Math.floor(months / 12), "year");
  }

  function focusComment(id: string) {
    const element = itemRefs.current.get(id);
    if (!element) return;
    element.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    setHighlighted(id);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlighted(null), 3500);
  }

  useEffect(() => {
    if (variant !== "detail") return;
    const navigateToFragment = () => {
      try {
        const hash = decodeURIComponent(window.location.hash.slice(1));
        if (!hash.startsWith("comment-")) return;
        const id = hash.slice("comment-".length);
        const element = itemRefs.current.get(id);
        if (!element) return;
        element.scrollIntoView({ behavior: "auto", block: "center" });
        setHighlighted(id);
        if (highlightTimer.current) clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setHighlighted(null), 3500);
      } catch { /* An invalid fragment should not break the page. */ }
    };
    const timer = window.setTimeout(navigateToFragment, 0);
    window.addEventListener("hashchange", navigateToFragment);
    return () => { clearTimeout(timer); window.removeEventListener("hashchange", navigateToFragment); if (highlightTimer.current) clearTimeout(highlightTimer.current); };
  }, [ids, variant]);

  async function shareComment(id: string) {
    const url = new URL(`/post/${postId}`, window.location.origin);
    url.hash = `comment-${id}`;
    const shareData = { title: "Комментарий", text: "Посмотри этот комментарий", url: url.toString() };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        setCopyMessage("Ссылка на комментарий скопирована.");
      } else window.prompt("Скопируйте ссылку на комментарий:", shareData.url);
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      window.prompt("Скопируйте ссылку на комментарий:", shareData.url);
    }
  }
  const profileHref = (comment: LocalComment) => {
    if (!comment.username) return undefined;
    if (comment.isAnonymous && !canSeeAnonymousAuthor) return undefined;
    const isOwnComment = comment.username.toLowerCase() === profile.username.toLowerCase();
    return isOwnComment ? "/profile" : `/user/${encodeURIComponent(comment.username)}`;
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canComment || !input.trim() || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      if (await onAdd(input.trim(), isAnonymous, replyId ?? undefined) !== false) { setInput(""); setReplyId(null); }
    } finally { sendingRef.current = false; setSending(false); }
  }

  async function saveCommentEdit(commentId: string) {
    if (!editDraft.trim() || savingEdit) return;
    setSavingEdit(true);
    setActionError("");
    try {
      if (await onEdit(commentId, editDraft.trim()) !== false) setEditingId(null);
      else setActionError("Не удалось сохранить комментарий. Попробуйте ещё раз.");
    } finally { setSavingEdit(false); }
  }

  async function deleteComment(index: number) {
    if (!window.confirm("Удалить этот комментарий?")) return;
    setActionError("");
    if (await onDelete(index) === false) setActionError("Не удалось удалить комментарий. Попробуйте ещё раз.");
  }

  const form = (
    <div>
      <button
        type="button"
        role="switch"
        aria-label="Комментировать анонимно"
        aria-checked={isAnonymous}
        disabled={!canComment}
        onClick={() => setIsAnonymous((value) => !value)}
        className="mb-2 flex cursor-pointer items-center [gap:var(--switch-label-gap)] [font-size:var(--font-sizes-meta)] [font-weight:var(--font-weights-bold)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>Анонимно</span>
        <span aria-hidden="true" className={`flex shrink-0 items-center [width:var(--switch-width)] [height:var(--switch-height)] [padding:var(--switch-padding)] [border-radius:var(--radii-panel)] [transition:background-color_var(--motion-transition-duration)_ease] motion-reduce:transition-none ${isAnonymous ? "bg-coral" : "[background:var(--colors-switch-off)]"}`}>
          <span className={`[width:var(--switch-thumb-size)] [height:var(--switch-thumb-size)] [border-radius:var(--radii-round)] [background:var(--colors-switch-thumb)] [box-shadow:var(--shadows-switch)] [transition:transform_var(--motion-transition-duration)_ease] motion-reduce:transition-none ${isAnonymous ? "[transform:translateX(calc(var(--switch-width)_-_var(--switch-padding)_*_2_-_var(--switch-thumb-size)))]" : "[transform:translateX(0)]"}`} />
        </span>
      </button>
      <p className="mb-2 text-muted [font-size:var(--font-sizes-meta)]">
        {canComment ? isAnonymous ? "Комментарий будет опубликован анонимно." : <>Комментарий от <strong>@{profile.username}</strong></> : <>Чтобы написать комментарий, <a href="/profile" className="underline">войдите или зарегистрируйтесь</a>.</>}
      </p>
      {replyId && <div className="mb-2 flex items-start justify-between gap-3 rounded-lg bg-peach px-3 py-2 text-sm"><span className="min-w-0"><span className="block font-semibold">Ответ на комментарий {replyTarget ? (replyTarget.isAnonymous ? "анонима" : `@${replyTarget.username}`) : "(уже удалён)"}</span>{replyTarget && <span className="block truncate text-muted">«{replyTarget.text}»</span>}</span><button type="button" onClick={() => setReplyId(null)} aria-label="Отменить ответ" className="shrink-0 text-muted">✕</button></div>}
      <form onSubmit={handleSubmit} className={classes.form}>
        <input
          ref={inputRef}
          type="text"
          disabled={!canComment}
          maxLength={2000}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Написать комментарий…"
          aria-label="Текст комментария"
          className={classes.input}
        />
        <button type="submit" disabled={!canComment || !input.trim() || sending || Boolean(replyId && !replyTarget)} className={`${classes.submit} disabled:cursor-not-allowed disabled:opacity-50`}>{sending ? "Отправка…" : "Отправить"}</button>
      </form>
      {sending && <WaitingForServer label="Комментарий отправляется…" />}
    </div>
  );

  const list = comments.length === 0 ? (
    <p className={classes.empty}>Пока нет комментариев. Напишите первый!</p>
  ) : (
    <ul className={classes.list}>
      {comments.map((comment, index) => (
        <li id={isDetail ? `comment-${comment.id}` : undefined} key={comment.id} ref={(element) => { if (element) itemRefs.current.set(comment.id, element); else itemRefs.current.delete(comment.id); }} className={`${classes.item} relative scroll-mt-24 transition-colors motion-reduce:transition-none ${highlighted === comment.id ? "!bg-peach ring-2 ring-coral" : ""}`}>
          {comment.parentId && <button type="button" onClick={() => focusComment(comment.parentId!)} className="mb-2 block w-full truncate border-l-2 border-coral pl-2 text-left text-xs text-muted hover:text-coral-deep">↳ Ответ на комментарий {(() => { const parent = comments.find((entry) => entry.id === comment.parentId); return parent ? `${parent.isAnonymous ? "анонима" : `@${parent.username}`}: «${parent.text}»` : "(уже удалён)"; })()}</button>}
          {profileHref(comment) ? (
            <Link href={profileHref(comment)!} aria-label={`Открыть профиль @${comment.username}`} className="shrink-0 rounded-full focus-visible:[outline:var(--borders-focus)_solid_var(--coral)]">
              <AuthorAvatar author={comment.username} src={comment.avatar} className="size-8 rounded-full object-cover" />
            </Link>
          ) : <AuthorAvatar author="Аноним" className="size-8 shrink-0 rounded-full object-cover" />}
          <span className={`${classes.author} inline-block align-top`}>
            {comment.isAnonymous ? <>
              Аноним
              {canSeeAnonymousAuthor && (profileHref(comment)
                ? <Link href={profileHref(comment)!} className="block text-muted [font-size:var(--font-sizes-meta)] [font-weight:var(--font-weights-medium)] no-underline hover:text-coral-deep">@{comment.username}</Link>
                : <span className="block text-muted [font-size:var(--font-sizes-meta)] [font-weight:var(--font-weights-medium)]">@{comment.username}</span>)}
            </> : profileHref(comment) ? <Link href={profileHref(comment)!} className="text-inherit no-underline hover:text-coral-deep">@{comment.username}:</Link> : <>@{comment.username}:</>}
          </span>
          {editingId === comment.id ? <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <textarea autoFocus rows={2} maxLength={2000} value={editDraft} onChange={(event) => setEditDraft(event.target.value)} aria-label="Изменить комментарий" className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none" />
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingId(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted">Отмена</button>
              <button type="button" disabled={!editDraft.trim() || savingEdit} onClick={() => void saveCommentEdit(comment.id)} className="rounded-lg bg-coral px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{savingEdit ? "Сохранение…" : "Сохранить"}</button>
            </div>
          </div> : <span className={`${classes.text} min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]`}>{renderTextWithHashtags(comment.text)}</span>}
          {comment.createdAt && Number.isFinite(comment.createdAt) && Math.abs(comment.createdAt) <= 8640000000000000 && <span className="group/comment-time relative inline-flex shrink-0 cursor-help">
            <time dateTime={new Date(comment.createdAt).toISOString()} title={new Date(comment.createdAt).toLocaleString("ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Almaty" })} className="text-xs text-muted">{relativeTime(comment.createdAt)}</time>
            <span role="tooltip" className="pointer-events-none absolute left-0 top-full z-30 mt-2 w-max max-w-[min(80vw,20rem)] rounded-lg bg-ink px-3 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/comment-time:opacity-100 group-focus-within/comment-time:opacity-100">
              {new Date(comment.createdAt).toLocaleString("ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Almaty" })}
            </span>
          </span>}
          <button type="button" disabled={!canComment} onClick={() => { setReplyId(comment.id); inputRef.current?.focus(); }} className="ml-2 text-xs text-muted hover:text-coral-deep disabled:opacity-50">Ответить</button>
          {editingId !== comment.id && <details open={openMenuId === comment.id} data-comment-menu className="relative ml-auto shrink-0 self-start">
            <summary aria-label="Действия с комментарием" onClick={(event) => { event.preventDefault(); setOpenMenuId((current) => current === comment.id ? null : comment.id); }} className="grid size-8 cursor-pointer list-none place-items-center rounded-full text-lg leading-none text-muted marker:hidden [&::-webkit-details-marker]:hidden hover:bg-peach hover:text-ink focus-visible:outline-2 focus-visible:outline-coral">⋯</summary>
            <div className="absolute right-0 top-full z-20 mt-1 min-w-36 rounded-xl border border-line bg-surface p-1 shadow-lg">
              <button type="button" onClick={() => { setOpenMenuId(null); void shareComment(comment.id); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-peach">Поделиться</button>
              {comment.username && comment.username.toLowerCase() === profile.username.toLowerCase() && <>
                <button type="button" onClick={() => { setOpenMenuId(null); setEditDraft(comment.text); setEditingId(comment.id); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-peach">Редактировать</button>
              </>}
              {(moderation.role === "admin" || comment.username?.toLowerCase() === profile.username.toLowerCase()) && <button type="button" onClick={() => { setOpenMenuId(null); void deleteComment(index); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">Удалить</button>}
            </div>
          </details>}
        </li>
      ))}
    </ul>
  );

  return (
    <section className={classes.panel} aria-label="Комментарии" onClick={(event) => event.stopPropagation()}>
      {isDetail && <h2 className="mb-[14px] font-display [font-size:var(--font-sizes-section)]">Комментарии · {comments.length}</h2>}
      {isDetail ? <>{form}{list}</> : <>{list}{form}</>}
      {copyMessage && <p role="status" className="m-0 text-xs text-muted">{copyMessage}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-coral-deep">{error}</p>}
      {actionError && <p role="alert" className="mt-2 text-sm text-coral-deep">{actionError}</p>}
    </section>
  );
}
