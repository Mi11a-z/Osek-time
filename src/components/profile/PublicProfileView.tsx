"use client";

import { CityLink } from "../posts/CityLink";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocalData } from "../../data/local-store";
import { accountReports, canViewAccountReports, useModeration } from "../../moderation";
import { followersOf, setFollowing, useFollowGraph } from "../../data/follows";
import { BackHeader } from "../ui/BackHeader";
import { PostCard } from "../posts/PostCard";
import { ProfileAvatar } from "./ProfileAvatar";
import { Icon } from "../ui/Icon";
import { FeedHeader } from "../feed/FeedHeader";
import { renderTextWithHashtags } from "../../hashtag";
import { FollowListDialog, type FollowAccount } from "./FollowListDialog";
import { AccountReportsLink } from "./AccountReportsLink";
import { sharedApiRequest, SharedApiError } from "../../lib/shared-api";
import type { PublicUser } from "../../data/public-user";

export function PublicProfileView({ username }: { username: string }) {
  const local = useLocalData();
  const { ready, posts, profile } = local;
  const moderation = useModeration();
  const graph = useFollowGraph();
  const [list, setList] = useState<"following" | "followers" | null>(null);
  const [lookup, setLookup] = useState<{ username: string; user: PublicUser | null; error?: string } | null>(null);
  const normalized = username.toLowerCase();
  useEffect(() => {
    const controller = new AbortController();
    void sharedApiRequest<{ user: PublicUser }>(`/api/users?username=${encodeURIComponent(normalized)}`, { signal: controller.signal })
      .then(({ user }) => { if (!controller.signal.aborted) setLookup({ username: normalized, user }); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setLookup({ username: normalized, user: null, error: error instanceof SharedApiError && error.status === 404 ? undefined : "Не удалось загрузить профиль. Попробуйте позже." }); });
    return () => controller.abort();
  }, [normalized]);
  const authoredPosts = posts.filter((post) => post.named && (post.authorUsername ?? (post.isOwn ? profile.username : post.author.toLowerCase())).toLowerCase() === normalized);
  const author = lookup?.username === normalized ? lookup.user : null;
  const visiblePosts = authoredPosts.filter((post) => !moderation.removed.includes(post.id))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  const authorName = author?.displayName || normalized;
  const banBadgeTitle = author?.banned
    ? author.bannedUntil
      ? `Выгнан из казахской степи до ${new Date(author.bannedUntil).toLocaleString("ru-RU", { dateStyle: "long", timeStyle: "short" })}`
      : "Выгнан из казахской степи бессрочно"
    : "";
  const viewer = profile.username.toLowerCase();
  const isOwn = Boolean(viewer) && viewer === normalized;
  const following = graph[normalized] ?? [];
  const followers = followersOf(graph, normalized);
  const accounts: FollowAccount[] = Array.from(new Map<string, FollowAccount>([
    { username: profile.username.toLowerCase(), name: profile.name, city: profile.city },
    ...(author ? [{ username: normalized, name: authorName, city: author.city, avatar: author.avatar ?? undefined }] : []),
    ...posts.filter((post) => post.named).map((post) => ({ username: (post.authorUsername ?? (post.isOwn ? profile.username : post.author.toLowerCase())).toLowerCase(), name: post.isOwn ? profile.name : post.author, city: post.city, avatar: post.avatar })),
  ].map((account) => [account.username, account] as [string, FollowAccount])).values());
  const accountMap = new Map(accounts.map((account) => [account.username, account]));
  const listAccounts = (usernames: string[]): FollowAccount[] => usernames.flatMap((name) => {
    const account = accountMap.get(name);
    return account ? [account] : [];
  });
  const reportsCount = canViewAccountReports(moderation.role)
    ? accountReports(moderation.reports, normalized, local).length
    : undefined;
  const isFollowing = (graph[viewer] ?? []).includes(normalized);

  if (!ready || !moderation.ready || lookup?.username !== normalized) return <main className="mx-auto max-w-3xl p-5"><BackHeader prefix="pf" /><p className="py-12 text-center text-muted">Загружаем профиль…</p></main>;
  if (!author) return <main className="mx-auto max-w-3xl p-5"><BackHeader prefix="pf" /><p className="py-12 text-center text-muted">{lookup.error ?? "Профиль не найден."}</p></main>;

  return <main className="mx-auto [max-width:var(--layout-profile-max-width)] [padding:var(--layout-profile-padding)]">
    <FeedHeader activeNav="Профиль" />
    <section className="overflow-hidden rounded-[var(--radii-panel)] border-solid border-ink bg-surface [border-width:var(--borders-strong)]">
      <div className="relative overflow-hidden [height:var(--profile-cover-height)] [background:radial-gradient(circle_at_85%_20%,var(--colors-cover-glow),transparent_40%),linear-gradient(120deg,var(--ink)_0%,var(--colors-cover-middle)_45%,var(--coral)_100%)]" aria-hidden="true">
        {author.avatar && <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={author.avatar} alt="" className="absolute inset-0 size-full scale-105 object-cover opacity-60 blur-[2px]" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-ink/35 to-coral/35" />
        </>}
      </div>
      <div className="flex items-start [gap:var(--profile-hero-gap)] [padding:var(--profile-hero-padding)] max-[650px]:flex-wrap max-[650px]:[padding:var(--profile-hero-padding-at650)]">
        <div className="relative shrink-0 [margin-top:var(--profile-avatar-overlap)]"><ProfileAvatar avatar={author.avatar} name={authorName} /></div>
        <div className="min-w-0 flex-1 pt-4"><h1 className="m-0 flex flex-wrap items-center gap-1.5 font-display tracking-[-0.02em] [font-size:var(--font-sizes-profile-name)] [font-weight:var(--font-weights-heavy)]">{authorName}{author.banned && <span role="img" aria-label={banBadgeTitle} title={banBadgeTitle} className="inline-grid size-9 shrink-0 place-items-center"><Icon name="banStamp" className="size-9" /></span>}</h1><p className="mt-1.5 text-muted">@{normalized} <span aria-hidden="true">·</span> <CityLink city={author.city} />{author.country && `, ${author.country}`}</p>{author.bio && <p className="mt-3.5 whitespace-pre-wrap leading-[1.5] [font-size:var(--font-sizes-body-medium)]">{renderTextWithHashtags(author.bio)}</p>}</div>
        <div className="mt-4 flex min-w-40 flex-col items-stretch gap-2 max-[650px]:mt-0 max-[650px]:w-full">
          {isOwn ? <Link href="/profile" className="rounded-full border border-ink px-[22px] py-3 text-center font-bold text-inherit no-underline hover:border-coral">Мой профиль</Link> : <button type="button" onClick={() => setFollowing(viewer, normalized, !isFollowing)} className={`cursor-pointer rounded-full border px-[22px] py-3 font-bold ${isFollowing ? "border-line bg-transparent text-ink hover:border-coral" : "border-coral bg-coral text-on-coral hover:bg-coral-deep"}`}>{isFollowing ? "Отписаться" : "Подписаться"}</button>}
          {!isOwn && <Link href={viewer ? `/messages/${encodeURIComponent(normalized)}` : "/profile"} className="rounded-full border border-ink px-[22px] py-3 text-center font-bold text-inherit no-underline hover:bg-ink hover:text-on-ink">Написать</Link>}
          {reportsCount !== undefined && normalized !== viewer && <AccountReportsLink username={normalized} count={reportsCount} />}
        </div>
      </div>
      <div className="grid grid-cols-3 border-solid border-line [border-top-width:var(--borders-thin)]"><div className="flex flex-col items-center gap-1 px-2 py-[18px]"><strong className="font-display [font-size:var(--font-sizes-stat)]">{visiblePosts.length}</strong><span className="text-muted [font-size:var(--font-sizes-label)]">Публикации</span></div><button type="button" onClick={() => setList("followers")} className="flex cursor-pointer flex-col items-center gap-1 border-solid border-line bg-transparent px-2 py-[18px] [border-left-width:var(--borders-thin)] hover:bg-peach/30"><strong className="font-display [font-size:var(--font-sizes-stat)]">{followers.length}</strong><span className="text-muted [font-size:var(--font-sizes-label)]">Подписчики</span></button><button type="button" onClick={() => setList("following")} className="flex cursor-pointer flex-col items-center gap-1 border-solid border-line bg-transparent px-2 py-[18px] [border-left-width:var(--borders-thin)] hover:bg-peach/30"><strong className="font-display [font-size:var(--font-sizes-stat)]">{following.length}</strong><span className="text-muted [font-size:var(--font-sizes-label)]">Подписки</span></button></div>
    </section>
    <section className="mt-5" aria-labelledby="public-profile-posts-heading">
      <div className="mb-3 border-b border-line pb-2"><h2 id="public-profile-posts-heading" className="m-0 inline-block min-w-40 rounded-full border border-coral bg-coral px-4 py-2 text-center text-sm font-semibold text-on-coral">Публикации <span className="ml-1.5 opacity-75">{visiblePosts.length}</span></h2></div>
      <div className="grid [gap:var(--profile-posts-gap)]">
      {visiblePosts.length ? visiblePosts.map((post) => (
        <div key={post.id}>
          {post.pinned && <p className="mb-2 text-xs font-semibold text-coral-deep">Закреплено</p>}
          <PostCard post={post} variant={post.image ? "photo" : "short"} profileLayout />
        </div>
      )) : <p className="py-10 text-center text-muted">Пока нет публикаций.</p>}
      </div>
    </section>
    {list && <FollowListDialog title={list === "following" ? "Подписки" : "Подписчики"} accounts={listAccounts(list === "following" ? following : followers)} viewerUsername={viewer} followedUsernames={graph[viewer] ?? []} onToggleFollow={(target, follow) => setFollowing(viewer, target, follow)} onClose={() => setList(null)} />}
  </main>;
}
