"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  useLocalData, toggleSharedLike, toggleLocalSaved,
  deleteSharedPost, editSharedPost, addSharedComment, deleteSharedComment,
  saveLocalProfile, saveLocalAvatar,
} from "../../data/local-store";
import { AuthForm } from "../auth/AuthForm";
import { logout } from "../../data/local-store";
import { AdminUnlockDialog } from "../admin/AdminUnlockDialog";
import { setRole, useModeration } from "../../moderation";
import { EditProfileModal, type ProfileForm } from "./EditProfileModal";
import { ProfileHeader } from "./ProfileHeader";
import { ProfilePostCard } from "./ProfilePostCard";
import { PostComposer } from "../feed/PostComposer";
import { followersOf, setFollowing, useFollowGraph } from "../../data/follows";
import { FollowListDialog, type FollowAccount } from "./FollowListDialog";
import { FeedHeader } from "../feed/FeedHeader";
import { PostCard } from "../posts/PostCard";
import Link from "next/link";


export function ProfileView() {
  const local = useLocalData();
  const { ready, posts, profile: user, avatar, error } = local;
  const moderation = useModeration();
  const [unlocking, setUnlocking] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [avatarDraft, setAvatarDraft] = useState<string | null>(null);
  const [readingAvatar, setReadingAvatar] = useState(false);
  const [followList, setFollowList] = useState<"following" | "followers" | null>(null);
  const [profileTab, setProfileTab] = useState<"posts" | "likes" | "saved" | "comments">("posts");
  const followGraph = useFollowGraph();
  const avatarRequest = useRef(0);

  useEffect(() => {
    const open = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.code === "KeyA") {
        event.preventDefault();
        setUnlocking(true);
      }
    };
    window.addEventListener("keydown", open);
    return () => { window.removeEventListener("keydown", open); avatarRequest.current += 1; };
  }, []);

  const isAdmin = moderation.role === "admin";
  const isBlocked = moderation.blocked.includes(user.username) || moderation.blocked.includes(user.name);
  const accounts: FollowAccount[] = Array.from(new Map<string, FollowAccount>([
    { username: user.username.toLowerCase(), name: user.name, city: user.city, avatar: avatar ?? undefined },
    ...posts.filter((post) => post.named).map((post) => ({ username: (post.authorUsername ?? (post.isOwn ? user.username : post.author.toLowerCase())).toLowerCase(), name: post.isOwn ? user.name : post.author, city: post.city, avatar: post.avatar })),
  ].map((account) => [account.username, account] as [string, FollowAccount])).values());
  const accountByUsername = new Map(accounts.map((account) => [account.username, account]));
  const followingUsernames = followGraph[user.username.toLowerCase()] ?? [];
  const followerUsernames = followersOf(followGraph, user.username.toLowerCase());
  const followAccounts = (usernames: string[]): FollowAccount[] => usernames.flatMap((username) => {
    const account = accountByUsername.get(username);
    return account ? [account] : [];
  });

  async function persistAvatar(value: string) {
    if (!await saveLocalAvatar(value)) { setAvatarDraft(value); return; }
    setAvatarDraft(null);
    setAvatarError("");
  }

  function handleAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const request = ++avatarRequest.current;
    setAvatarError("");
    setReadingAvatar(false);
    if (!file.type.startsWith("image/")) { setAvatarError("Выберите изображение для фото профиля."); return; }
    setReadingAvatar(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (request !== avatarRequest.current) return;
      setReadingAvatar(false);
      if (typeof reader.result === "string") persistAvatar(reader.result);
      else setAvatarError("Не удалось прочитать фото. Попробуйте ещё раз.");
    };
    reader.onerror = () => {
      if (request !== avatarRequest.current) return;
      setReadingAvatar(false);
      setAvatarError("Не удалось прочитать фото. Попробуйте ещё раз.");
    };
    reader.readAsDataURL(file);
  }

  function saveProfile(form: ProfileForm) {
    return saveLocalProfile(form);
  }


  const availablePosts = posts.filter((post) => (
    !moderation.removed.includes(post.id) &&
    !(post.named && moderation.blocked.includes(post.author)) &&
    !(post.isOwn && isBlocked)
  ));
  const ownPosts = availablePosts.filter((post) => post.isOwn);
  const visiblePosts = [...ownPosts];
  visiblePosts.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  const myComments = availablePosts.flatMap((post) => post.myCommentIndexes.flatMap((index) => {
    const comment = post.comments[index];
    return comment ? [{ comment, post }] : [];
  })).sort((a, b) => (b.comment.createdAt ?? b.post.createdAt ?? 0) - (a.comment.createdAt ?? a.post.createdAt ?? 0));
  const profilePosts = profileTab === "posts" ? visiblePosts
    : profileTab === "likes" ? availablePosts.filter((post) => post.liked)
      : profileTab === "saved" ? availablePosts.filter((post) => post.saved)
        : availablePosts.filter((post) => post.myCommentIndexes.length > 0);
  const profileFilters = [
    { id: "posts", label: "Публикации", count: visiblePosts.length },
    { id: "likes", label: "Лайки", count: availablePosts.filter((post) => post.liked).length },
    { id: "saved", label: "Сохранённое", count: availablePosts.filter((post) => post.saved).length },
    { id: "comments", label: "Мои комментарии", count: myComments.length },
  ] as const;
  const stats = {
    posts: ownPosts.length,
    following: followingUsernames.length,
    followers: followerUsernames.length,
  };

  if (ready && !user.username) return <AuthForm />;

  return (
    <main className="mx-auto [max-width:var(--layout-profile-max-width)] [padding:var(--layout-profile-padding)]">
      <FeedHeader activeNav="Профиль" />
      {ready && (moderation.role === "admin" || moderation.role === "moderator") && <Link href="/admin/message-reports" className="mb-4 inline-block text-sm text-muted hover:text-coral-deep">Жалобы на сообщения</Link>}
      {!ready || !moderation.ready ? <p role="status" className="py-[50px] text-center text-muted">Загружаем профиль…</p> : (
        <>
          <ProfileHeader user={user} avatar={avatar} onAvatarChange={handleAvatar} stats={stats} onEdit={() => setEditingProfile(true)} onLogout={() => { void logout().catch(() => setAvatarError("Не удалось выйти. Повторите попытку.")); }} isAdmin={isAdmin} onLeaveModeration={moderation.role === "moderator" ? () => setRole("user") : undefined} onShowFollowing={() => setFollowList("following")} onShowFollowers={() => setFollowList("followers")} />
          {error && <p role="alert" className="mt-4 rounded-xl bg-peach p-4 text-coral-deep">{error}</p>}
          {avatarError && <p role="alert" className="mt-3 text-coral-deep">{avatarError}</p>}
          {readingAvatar && <p role="status" className="mt-3 text-muted">Читаем фото…</p>}
          {avatarDraft && <button type="button" onClick={() => persistAvatar(avatarDraft)} className="mt-3 cursor-pointer text-coral-deep underline">Повторить сохранение выбранного фото</button>}
          <section className="mt-5" aria-labelledby="profile-posts-heading">
            <div className="mb-3 grid grid-cols-[repeat(4,minmax(0,1fr))_auto] items-center gap-2 border-b border-line pb-2 max-[760px]:grid-cols-2">
              <h2 id="profile-posts-heading" className="sr-only">Разделы профиля</h2>
              <div role="group" aria-label="Разделы активности профиля" className="col-span-4 grid grid-cols-4 gap-2 max-[760px]:col-span-2 max-[760px]:grid-cols-2">
                {profileFilters.map((filter) => (
                  <button key={filter.id} type="button" aria-pressed={profileTab === filter.id} onClick={() => setProfileTab(filter.id)} className={`min-w-0 min-h-10 cursor-pointer rounded-full border px-2 py-2 text-center text-sm font-semibold leading-tight transition-colors sm:px-3 ${profileTab === filter.id ? "border-coral bg-coral text-on-coral" : "border-line bg-transparent text-ink hover:border-coral hover:text-coral-deep"}`}>
                    {filter.label}<span className="ml-1.5 opacity-75">{filter.count}</span>
                  </button>
                ))}
              </div>
              {!isBlocked && <div className="max-[760px]:col-span-2 max-[760px]:justify-self-end"><PostComposer variant="profile" /></div>}
            </div>
          </section>
          {isBlocked && (
            <p className="mb-5 rounded-[var(--cards-profile-radius)] border-solid border-coral bg-peach px-5 py-4 text-coral-deep [border-width:var(--borders-thin)]">Ваш аккаунт заблокирован модератором: публиковать новые посты нельзя.</p>
          )}
          <section className="grid [gap:var(--profile-posts-gap)]" aria-label={profileTab === "comments" ? "Мои комментарии" : "Публикации профиля"}>
            {profileTab === "comments" ? myComments.length === 0 ? <p className="py-[50px] text-center text-muted">Вы пока не оставляли комментарии.</p> : myComments.map(({ comment, post }) => (
              <article key={`${post.id}:${comment.id}`} className="rounded-[var(--cards-profile-radius)] border border-line bg-surface p-4 sm:p-5">
                <p className="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{comment.text}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
                  <span className="min-w-0 flex-1 truncate text-muted">В публикации: {post.text || "Фото или опрос"}</span>
                  <Link href={`/post/${post.id}#comment-${encodeURIComponent(comment.id)}`} className="shrink-0 font-semibold text-coral-deep no-underline hover:underline">К комментарию →</Link>
                </div>
              </article>
            )) : profilePosts.length === 0 ? <p className="py-[50px] text-center text-muted">{profileTab === "posts" ? "Здесь пока ничего нет." : profileTab === "likes" ? "Вы пока не ставили лайки." : "Сохранённых публикаций пока нет."}</p> : profileTab === "posts" ? profilePosts.map((post) => (
              <ProfilePostCard
                key={post.id} post={post} onLike={toggleSharedLike} onSave={toggleLocalSaved}
                onDelete={deleteSharedPost} onEdit={editSharedPost}
                onAddComment={addSharedComment} onDeleteComment={deleteSharedComment}
              />
            )) : profilePosts.map((post) => <PostCard key={post.id} post={post} variant={post.image ? "photo" : "short"} />)}
          </section>
          {editingProfile && <EditProfileModal profile={user} onSave={saveProfile} onClose={() => setEditingProfile(false)} error={error} />}
          {followList && <FollowListDialog title={followList === "following" ? "Подписки" : "Подписчики"} accounts={followAccounts(followList === "following" ? followingUsernames : followerUsernames)} viewerUsername={user.username.toLowerCase()} followedUsernames={followingUsernames} onToggleFollow={(target, follow) => setFollowing(user.username, target, follow)} onClose={() => setFollowList(null)} />}
        </>
      )}
      {unlocking && <AdminUnlockDialog onClose={() => setUnlocking(false)} />}
    </main>
  );
}
