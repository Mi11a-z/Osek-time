"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { deleteSharedPost, useLocalData, type LocalPost } from "../../data/local-store";
import { PostPoll } from "./PostPoll";
import { usePostInteractions } from "../../usePostInteractions";
import { usePostViews } from "../../usePostViews";
import { PostAuthor } from "./PostAuthor";
import { PostActions } from "./PostActions";
import { ViewsCount } from "./ViewsCount";
import { PostMenu } from "../profile/PostMenu";
import { ReportDialog } from "./ReportDialog";
import { blockUser, unblockUser, removePost, useModeration } from "../../moderation";
import { renderTextWithHashtags } from "@/src/hashtag";
import { sharedApiRequest } from "@/src/lib/shared-api";

type PostCardProps = {
  post: LocalPost;
  variant: "featured" | "photo" | "short";
  onHashtagClick?: (tag: string) => void;
  onCityClick?: (city: string) => void;
  profileLayout?: boolean;
};

const linkClass = "whitespace-pre-wrap [overflow-wrap:anywhere] text-inherit no-underline focus-visible:[outline:var(--borders-focus)_solid_var(--coral)] focus-visible:outline-offset-4";
const featuredCardClass = "flex flex-col [padding:var(--cards-featured-padding)] [border:var(--borders-featured)_solid_var(--ink)] max-[1240px]:[padding:var(--cards-featured-padding-at1240)] max-[800px]:[padding:var(--cards-featured-padding-at800)] max-[480px]:[padding:var(--cards-featured-padding-at480)]";
const compactCardClass = "[border:var(--borders-thin)_solid_var(--colors-card-border)] [padding:var(--cards-compact-padding)] max-[1000px]:[padding:var(--cards-compact-padding-at1000)] max-[800px]:[padding:var(--cards-compact-padding-at800)] max-[480px]:[padding:var(--cards-compact-padding-at480)]";

export function PostCard({ post, variant, onHashtagClick, onCityClick, profileLayout = false }: PostCardProps) {
  const router = useRouter();
  const interactions = usePostInteractions(post.id, post);
  const views = usePostViews(post.id);
  const { profile, error } = useLocalData();
  const { role, removed, blocked } = useModeration();
  const [reporting, setReporting] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const isAdmin = role === "admin";
  const authorUsername = post.authorUsername || (post.isOwn ? profile.username : "");
  // Сохраняем прежнюю связь собственных публикаций с жалобами и блокировками.
  const authorId = post.named ? (post.isOwn ? profile.name : post.author) : null;
  const authorBlocked = Boolean(authorUsername && blocked.some((name) => name.toLowerCase() === authorUsername.toLowerCase())) || Boolean(authorId && blocked.some((name) => name.toLowerCase() === authorId.toLowerCase()));


  // Бан автора не меняет видимость и авторство уже опубликованных постов.
  if (removed.includes(post.id)) return null;

  function saveAction(action: () => boolean): boolean {
    const saved = action();
    setActionFailed(!saved);
    return saved;
  }

  async function runAdminAction(action: string, payload: Record<string, unknown>, localUpdate: () => void) {
    try {
      await sharedApiRequest("/api/admin/moderation", { method: "POST", body: JSON.stringify({ action, ...payload }) });
      localUpdate();
      window.location.reload();
    } catch (cause) {
      setActionFailed(true);
    }
  }

  const href = `/post/${post.id}`;
  const featured = variant === "featured";
  const copySize = variant === "short"
    ? "mt-1.5 [font-size:var(--cards-short-text-size)] max-[1240px]:[font-size:var(--cards-short-text-size-at1240)] max-[800px]:[font-size:var(--cards-short-text-size-at800)] max-[480px]:[font-size:var(--font-sizes-body-medium)]"
    : "mt-2 [font-size:var(--cards-text-size)] max-[1240px]:[font-size:var(--cards-text-size-at1240)] max-[800px]:[font-size:var(--cards-text-size-at800)] max-[480px]:[font-size:var(--font-sizes-body-medium)]";

  return (
    <article
      className={`min-w-0 cursor-pointer [color:var(--colors-ink)] [background:var(--cards-background)] [transition:box-shadow_var(--motion-transition-duration)_ease] hover:[box-shadow:var(--shadows-card-hover)] motion-reduce:[transition:none] ${profileLayout ? "border-solid border-line [padding:var(--cards-profile-padding)] [border-width:var(--borders-thin)] [border-radius:var(--cards-profile-radius)]" : `[border-radius:var(--cards-radius)] ${featured ? featuredCardClass : compactCardClass}`}`}
      onClick={() => router.push(href)}
    >
      <PostAuthor
        author={post.author}
        avatar={post.avatar}
        named={post.named}
        isOwn={post.isOwn}
        username={post.authorUsername}
        city={post.city}
        onCityClick={onCityClick}
        minutes={post.minutes}
        createdAt={post.createdAt}
        variant={featured ? "featured" : "compact"}
        menu={
          <PostMenu
            variant="header"
            shareUrl={href}
            onReport={() => setReporting(true)}
            onDelete={post.isOwn ? () => saveAction(() => deleteSharedPost(post.id)) : isAdmin ? () => void runAdminAction("hide-post", { postId: post.id }, () => removePost(post.id, { authorId, author: post.author, postText: post.text })) : undefined}
            deleteLabel={post.isOwn ? "Удалить публикацию" : "Удалить пост (админ)"}
            blockUsername={isAdmin ? authorUsername ?? undefined : undefined}
            onBlockAuthor={isAdmin && authorUsername ? () => blockUser(authorId ?? authorUsername, post.author) : undefined}
            authorBlocked={authorBlocked}
            onUnblockAuthor={isAdmin && authorBlocked && authorUsername ? () => void runAdminAction("unblock-user", { username: authorUsername }, () => unblockUser(authorId ?? authorUsername)) : undefined}
          />
        }
      />
      {featured ? (post.text.trim() || post.question ? (
        <blockquote className="mt-[22px] grid [grid-template-columns:var(--cards-quote-columns)] [gap:var(--cards-quote-gap)] [margin-bottom:var(--cards-quote-bottom)] min-[1600px]:mt-7 max-[1240px]:[grid-template-columns:var(--cards-quote-columns-at1240)] max-[1240px]:[gap:var(--cards-quote-gap-at1240)] max-[1000px]:mt-3.5 max-[800px]:[grid-template-columns:var(--cards-quote-columns-at800)] max-[800px]:[gap:var(--cards-quote-gap-at800)] max-[800px]:[margin-block:20px_35px] max-[480px]:[grid-template-columns:var(--cards-quote-columns-at480)] max-[480px]:[gap:var(--cards-quote-gap-at480)] max-[480px]:[margin-block:20px_30px]">
          <span className="font-display [font-weight:var(--font-weights-bold)] [font-size:var(--headings-quote-mark)] leading-[0.95] text-coral tracking-[-0.09em] max-[1240px]:[font-size:var(--headings-quote-mark-at1240)] max-[1000px]:[font-size:var(--headings-quote-mark-at1000)] max-[800px]:[font-size:var(--headings-quote-mark-at800)] max-[480px]:[font-size:var(--headings-quote-mark-at480)]" aria-hidden="true">“</span>
          <div>
            <p className="font-display [font-size:var(--headings-quote)] [font-weight:var(--font-weights-heavy)] [line-height:var(--headings-quote-line-height)] [letter-spacing:var(--headings-quote-letter-spacing)] text-pretty max-[1240px]:[font-size:var(--headings-quote-at1240)] max-[1000px]:[font-size:var(--headings-quote-at1000)] max-[800px]:[font-size:var(--headings-quote-at800)] max-[480px]:[font-size:var(--headings-quote-at480)] max-[480px]:[line-height:var(--headings-quote-line-height-at480)]">
              <span className={linkClass}>{renderTextWithHashtags(post.text, onHashtagClick, href)}</span>
            </p>
            {post.question && <p className="[margin-top:var(--headings-question-gap)] font-display [font-size:var(--headings-question)] [font-weight:var(--font-weights-medium)] [line-height:var(--headings-question-line-height)] tracking-[-0.035em] max-[1240px]:[font-size:var(--headings-question-at1240)] max-[1000px]:[font-size:var(--headings-question-at1000)] max-[800px]:[font-size:var(--headings-question-at800)] max-[480px]:[font-size:var(--headings-question-at480)] max-[480px]:[margin-top:var(--headings-question-gap-at480)]">{renderTextWithHashtags(post.question, onHashtagClick, href)}</p>}
          </div>
        </blockquote>
      ) : null) : post.text.trim() ? (
        <p className={`[font-weight:var(--font-weights-medium)] [line-height:var(--cards-text-line-height)] tracking-[-0.025em] ${copySize}`}>
          <span className={linkClass}>{renderTextWithHashtags(post.text, onHashtagClick, href)}</span>
        </p>
      ) : null}

      {post.image && (
        <Image
          className="mt-2.5 block h-auto max-h-[650px] w-full rounded-[var(--images-radius)] object-contain"
          src={post.image}
          alt={post.imageAlt ?? ""}
          width={2172}
          height={724}
          sizes="(max-width: 940px) 100vw, 880px"
        />
      )}

      {post.poll && <PostPoll postId={post.id} poll={post.poll} />}

      <div className="flex w-full flex-col" onClick={(event) => event.stopPropagation()}>
        <PostActions
          likes={interactions.likes}
          isLiked={interactions.isLiked}
          isSaved={interactions.isSaved}
          commentCount={interactions.comments.length}
          onLike={() => saveAction(interactions.toggleLike)}
          onSave={() => saveAction(interactions.toggleSave)}
          commentsHref={`${href}#post-comments`}
          showMore={false}
          separated={featured}
        />
        <div className="mt-2 flex justify-end">
          <ViewsCount count={views} />
        </div>
        {actionFailed && error && <p role="alert" className="mt-3 rounded-xl bg-peach p-3 text-coral-deep">{error}</p>}
        {reporting && (
          <ReportDialog
            post={{ postId: post.id, postText: post.text, postAuthor: post.author, authorId }}
            onClose={() => setReporting(false)}
          />
        )}
      </div>
    </article>
  );
}
