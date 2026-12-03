"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocalData, type LocalComment } from "../data/local-store";
import { useModeration } from "../moderation";
import { AuthorAvatar } from "./posts/AuthorAvatar";

type CommentsProps = {
  comments: LocalComment[];
  onAdd: (text: string, isAnonymous: boolean, parentId?: string) => boolean | void | Promise<boolean | void>;
  onDelete: (index: number) => void;
  variant: "feed" | "detail";
  error?: string | null;
};

const styles = {
  feed: {
    panel: "flex flex-col [gap:var(--comments-gap)] [margin-top:var(--comments-top)] [padding-top:var(--comments-padding-top)] [border-top:var(--borders-thin)_solid_var(--line)]",
    form: "mt-1 flex [gap:var(--comments-form-gap)]",
    input: "min-w-0 flex-1 [padding:var(--comments-input-padding)] [border-radius:var(--radii-button)] [border:var(--borders-thin)_solid_var(--line)] [background:var(--colors-white)] [font-size:var(--font-sizes-label)]",
    submit: "cursor-pointer bg-coral text-white [padding:var(--comments-button-padding)] [border-radius:var(--radii-button)] [font-weight:var(--font-weights-bold)] [font-size:var(--font-sizes-label)]",
    list: "m-0 flex list-none flex-col overflow-y-auto p-0 [gap:var(--comments-list-gap)] [max-height:var(--comments-list-max-height)]",
    item: "flex items-center gap-2 [overflow-wrap:anywhere] [background:var(--colors-comment-surface)] [padding:var(--comments-item-padding)] [border-radius:var(--radii-small)] [font-size:var(--font-sizes-label)]",
    author: "mr-2 [font-weight:var(--font-weights-bold)]",
    text: "",
    remove: "cursor-pointer border-0 bg-transparent px-[6px] py-[2px] text-muted [font-size:var(--font-sizes-meta)]",
    empty: "text-muted [font-size:var(--font-sizes-label)]",
  },
  detail: {
    panel: "mt-7",
    form: "mb-[18px] flex gap-[10px]",
    input: "min-w-0 flex-1 px-4 py-3 [border:var(--borders-thin)_solid_var(--line)] [border-radius:var(--radii-input)] [background:var(--colors-white)] [font-size:var(--font-sizes-input)] outline-none focus:border-coral",
    submit: "cursor-pointer border-0 bg-coral px-[22px] py-3 text-white [border-radius:var(--radii-input)] [font-weight:var(--font-weights-bold)]",
    list: "m-0 grid list-none gap-[10px] p-0",
    item: "flex flex-wrap items-center gap-2 bg-surface px-4 py-3 [border:var(--borders-thin)_solid_var(--line)] [border-radius:var(--radii-input)]",
    author: "[font-weight:var(--font-weights-bold)]",
    text: "min-w-0 flex-1 [overflow-wrap:anywhere]",
    remove: "cursor-pointer border-0 bg-transparent text-muted",
    empty: "py-[30px] text-center text-muted",
  },
};

export function Comments({ comments, onAdd, onDelete, variant, error }: CommentsProps) {
  const [input, setInput] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [replyId, setReplyId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const { profile, ready } = useLocalData();
  const moderation = useModeration();
  const canSeeAnonymousAuthor = moderation.ready && (moderation.role === "admin" || moderation.role === "moderator");
  const canComment = ready && /^[a-z0-9_.]{3,20}$/i.test(profile.username);
  const isDetail = variant === "detail";
  const classes = styles[variant];
  const replyTarget = comments.find((comment) => comment.id === replyId);
  const profileHref = (comment: LocalComment) => {
    if (!comment.username) return undefined;
    if (comment.isAnonymous && !canSeeAnonymousAuthor) return undefined;
    const isOwnComment = comment.username.toLowerCase() === profile.username.toLowerCase();
    return isOwnComment ? "/profile" : `/user/${encodeURIComponent(comment.username)}`;
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canComment || !input.trim() || sending) return;
    setSending(true);
    try {
      if (await onAdd(input.trim(), isAnonymous, replyId ?? undefined) !== false) { setInput(""); setReplyId(null); }
    } finally { setSending(false); }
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
      {replyId && <div className="mb-2 flex items-center justify-between gap-3 rounded-lg bg-peach px-3 py-2 text-sm"><span>Ответ {replyTarget ? (replyTarget.isAnonymous ? "анониму" : `@${replyTarget.username}`) : "на удалённый комментарий"}</span><button type="button" onClick={() => setReplyId(null)} aria-label="Отменить ответ" className="text-muted">✕</button></div>}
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
    </div>
  );

  const list = comments.length === 0 ? (
    <p className={classes.empty}>Пока нет комментариев. Напишите первый!</p>
  ) : (
    <ul className={classes.list}>
      {comments.map((comment, index) => (
        <li id={`comment-${comment.id}`} key={comment.id} ref={(element) => { if (element) itemRefs.current.set(comment.id, element); else itemRefs.current.delete(comment.id); }} className={`${classes.item} scroll-mt-24 target:bg-peach`}>
          {comment.parentId && <button type="button" onClick={() => itemRefs.current.get(comment.parentId!)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="mb-2 block w-full truncate border-l-2 border-coral pl-2 text-left text-xs text-muted hover:text-coral-deep">↳ Ответ {(() => { const parent = comments.find((entry) => entry.id === comment.parentId); return parent ? `${parent.isAnonymous ? "анониму" : `@${parent.username}`}: ${parent.text}` : "на комментарий"; })()}</button>}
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
          <span className={classes.text}>{comment.text}</span>
          <button type="button" disabled={!canComment} onClick={() => { setReplyId(comment.id); inputRef.current?.focus(); }} className="ml-2 text-xs text-muted hover:text-coral-deep disabled:opacity-50">Ответить</button>
          {comment.username && comment.username.toLowerCase() === profile.username.toLowerCase() && <button type="button" className={classes.remove} onClick={() => onDelete(index)} aria-label={`Удалить комментарий: ${comment.text}`}>
            удалить
          </button>}
        </li>
      ))}
    </ul>
  );

  return (
    <section className={classes.panel} aria-label="Комментарии" onClick={(event) => event.stopPropagation()}>
      {isDetail && <h2 className="mb-[14px] font-display [font-size:var(--font-sizes-section)]">Комментарии · {comments.length}</h2>}
      {isDetail ? <>{form}{list}</> : <>{list}{form}</>}
      {error && <p role="alert" className="mt-2 text-sm text-coral-deep">{error}</p>}
    </section>
  );
}
