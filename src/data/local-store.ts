"use client";

import { useSyncExternalStore } from "react";
import type { AuthUser } from "../lib/auth-types";
import { sharedApiRequest } from "../lib/shared-api";
import { EMPTY_LOCAL_SNAPSHOT, type LocalComment, type LocalPost, type LocalProfile, type LocalSnapshot } from "./local-state";
export type { LocalComment, LocalPost, LocalProfile, LocalSnapshot } from "./local-state";

const guestProfile: LocalProfile = { name: "", username: "", city: "", country: "", bio: "" };
let serverUser: AuthUser | null = null;
let sessionGeneration = 0;
let sessionLoaded = false;
let snapshot: LocalSnapshot = EMPTY_LOCAL_SNAPSHOT;
const listeners = new Set<() => void>();
let subscribers = 0;
let sharedSyncTimer: number | undefined;
let sharedSyncInFlight = false;
function emit() { listeners.forEach((listener) => listener()); }

export const localStore = {
  getSnapshot: () => snapshot,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  setServerIdentity(profile: LocalProfile, avatar: string | null) {
    const changed = snapshot.profile.username !== profile.username;
    snapshot = { ...snapshot, profile, avatar, posts: changed ? [] : snapshot.posts.map((post) => ({
      ...post,
      avatar: post.isOwn && post.named ? avatar ?? undefined : post.avatar,
      comments: post.comments.map((comment) => !comment.isAnonymous && comment.username.toLowerCase() === profile.username.toLowerCase() ? { ...comment, avatar: avatar ?? undefined } : comment),
    })) };
    emit();
  },
  replacePostsFromServer(posts: LocalPost[]) { snapshot = { ...snapshot, posts, error: null }; emit(); },
  setExternalError(error: string | null) { snapshot = { ...snapshot, error }; emit(); },
  toggleLocalSaved(postId: number) {
    const posts = snapshot.posts.map((post) => post.id === postId ? { ...post, saved: !post.saved } : post);
    snapshot = { ...snapshot, posts };
    emit();
    return true;
  },
};
export const getLocalSnapshot = localStore.getSnapshot;

export async function refreshSession() {
  const generation = sessionGeneration;
  const { user } = await sharedApiRequest<{ user: AuthUser | null }>("/api/auth/me");
  if (generation !== sessionGeneration) return;
  sessionLoaded = true;
  serverUser = user;
  localStore.setServerIdentity(user ? { name: user.name, username: user.username, city: user.city, country: user.country, bio: user.bio } : guestProfile, user?.avatar ?? null);
}
export function getSessionUser() { return serverUser; }

export async function logout() {
  sessionGeneration++;
  await sharedApiRequest("/api/auth/logout", { method: "POST", body: "{}" });
  serverUser = null;
  sessionLoaded = true;
  localStore.setServerIdentity(guestProfile, null);
  await syncSharedPosts();
}

export async function syncSharedPosts() {
  if (sharedSyncInFlight) return;
  sharedSyncInFlight = true;
  try {
    if (!sessionLoaded) await refreshSession();
    const generation = sessionGeneration;
    const posts = await sharedApiRequest<LocalPost[]>("/api/posts");
    if (generation === sessionGeneration) localStore.replacePostsFromServer(posts);
  } catch (error) {
    serverUser = null;
    localStore.setServerIdentity(guestProfile, null);
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось загрузить публикации из общей базы.");
  } finally { sharedSyncInFlight = false; }
}

export function toggleSharedLike(postId: number, liked?: boolean) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  const post = snapshot.posts.find((entry) => entry.id === postId);
  const nextLiked = liked ?? (post ? !post.liked : undefined);
  if (nextLiked === undefined) return false;
  void sharedApiRequest(`/api/posts/${postId}/likes`, { method: "POST", body: JSON.stringify({ liked: nextLiked }) })
    .then(syncSharedPosts)
    .catch(async (error: unknown) => { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось обновить лайк."); });
  return true;
}

export async function publishSharedPost(input: { text: string; image?: string; poll?: { question: string; options: string[]; durationHours: number; multiple: boolean }; isAnonymous: boolean; city?: string }) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try { await sharedApiRequest("/api/posts", { method: "POST", body: JSON.stringify(input) }); await syncSharedPosts(); return true; }
  catch (error) { localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить публикацию."); return false; }
}

export async function voteSharedPoll(postId: number, choices: number[]) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try { await sharedApiRequest(`/api/posts/${postId}/poll`, { method: "POST", body: JSON.stringify({ choices }) }); await syncSharedPosts(); return true; }
  catch (error) { localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить голос."); return false; }
}

export async function addSharedComment(postId: number, text: string, isAnonymous: boolean, parentId?: string) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try { await sharedApiRequest(`/api/posts/${postId}/comments`, { method: "POST", body: JSON.stringify({ text, isAnonymous, parentId }) }); await syncSharedPosts(); return true; }
  catch (error) { localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить комментарий."); return false; }
}

export function deleteSharedComment(postId: number, index: number, expectedComments?: readonly LocalComment[]) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  const comment = expectedComments?.[index] ?? snapshot.posts.find((entry) => entry.id === postId)?.comments[index];
  if (!comment) return false;
  return sharedApiRequest(`/api/posts/${postId}/comments`, { method: "DELETE", body: JSON.stringify({ commentId: comment.id }) })
    .then(async () => { await syncSharedPosts(); return true; })
    .catch(async (error: unknown) => { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось удалить комментарий."); return false; });
}

export async function editSharedComment(postId: number, commentId: string, text: string) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try { await sharedApiRequest(`/api/posts/${postId}/comments`, { method: "PATCH", body: JSON.stringify({ commentId, text: text.trim() }) }); await syncSharedPosts(); return true; }
  catch (error) { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось изменить комментарий."); return false; }
}

export function deleteSharedPost(postId: number) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  void sharedApiRequest(`/api/posts/${postId}`, { method: "DELETE", body: "{}" }).then(syncSharedPosts)
    .catch(async (error: unknown) => { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось удалить публикацию."); });
  return true;
}

export function editSharedPost(postId: number, text: string) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  void sharedApiRequest(`/api/posts/${postId}`, { method: "PATCH", body: JSON.stringify({ text: text.trim() }) }).then(syncSharedPosts)
    .catch(async (error: unknown) => { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить изменения публикации."); });
  return true;
}

export function toggleLocalSaved(postId: number) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  const post = snapshot.posts.find((entry) => entry.id === postId);
  if (!post) return false;
  const saved = !post.saved;
  localStore.toggleLocalSaved(postId);
  void sharedApiRequest("/api/saved", { method: "POST", body: JSON.stringify({ postId, saved }) }).then(syncSharedPosts)
    .catch(async (error: unknown) => { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось изменить сохранённые публикации."); });
  return true;
}

export function setLocalPinned(postId: number, pinned: boolean) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  void sharedApiRequest(`/api/posts/${postId}/pin`, { method: "POST", body: JSON.stringify({ pinned }) }).then(syncSharedPosts)
    .catch(async (error: unknown) => { await syncSharedPosts(); localStore.setExternalError(error instanceof Error ? error.message : "Не удалось закрепить публикацию."); });
  return true;
}

export async function saveLocalProfile(profile: LocalProfile) { return updateProfile(profile); }
export async function saveLocalAvatar(avatar: string | null) { return updateProfile({ avatar }); }
async function updateProfile(data: object) {
  try { await sharedApiRequest("/api/auth/me", { method: "PATCH", body: JSON.stringify(data) }); await refreshSession(); return true; }
  catch (error) { localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить профиль."); return false; }
}

function subscribeLocalData(listener: () => void) {
  const unsubscribe = localStore.subscribe(listener);
  if (subscribers++ === 0) {
    void syncSharedPosts();
    sharedSyncTimer = window.setInterval(() => { void syncSharedPosts(); }, 15_000);
    window.addEventListener("focus", syncSharedPosts);
  }
  return () => {
    unsubscribe();
    if (--subscribers === 0) {
      if (sharedSyncTimer !== undefined) window.clearInterval(sharedSyncTimer);
      sharedSyncTimer = undefined;
      window.removeEventListener("focus", syncSharedPosts);
    }
  };
}

export function useLocalData() {
  return useSyncExternalStore(subscribeLocalData, localStore.getSnapshot, () => EMPTY_LOCAL_SNAPSHOT);
}
