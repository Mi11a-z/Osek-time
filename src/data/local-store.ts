"use client";

import type { AuthUser } from "../lib/auth-types";
import { useSyncExternalStore } from "react";
import { createLocalStore, EMPTY_LOCAL_SNAPSHOT, LEGACY_STORAGE_KEYS, LOCAL_STORAGE_KEY } from "./local-state";
import { sharedApiRequest } from "../lib/shared-api";
export type { LocalComment, LocalPost, LocalProfile, LocalSnapshot } from "./local-state";
import type { LocalComment, LocalPost } from "./local-state";

const guest = { name: "", username: "", city: "", country: "", bio: "" };
let serverUser: AuthUser | null = null;
let sessionGeneration = 0;
const memory = new Map<string, string>();
const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
memory.set(LOCAL_STORAGE_KEY, JSON.stringify({ version: 3, posts: [], profile: guest, avatar: null }));
export const localStore = createLocalStore(() => storage, true);
export async function refreshSession() {
  const generation = sessionGeneration;
  const { user } = await sharedApiRequest<{ user: AuthUser | null }>("/api/auth/me");
  if (generation !== sessionGeneration) return;
  serverUser = user;
  localStore.setServerIdentity(user ? { name: user.name, username: user.username, city: user.city, country: user.country, bio: user.bio } : guest, user?.avatar ?? null);
}
export function getSessionUser() { return serverUser; }
export async function logout() {
  sessionGeneration++;
  await sharedApiRequest("/api/auth/logout", { method: "POST", body: "{}" });
  serverUser = null;
  localStore.setServerIdentity(guest, null);
  await syncSharedPosts();
}

export const getLocalSnapshot = localStore.getSnapshot;
let subscribers = 0;
let sharedSyncTimer: number | undefined;
let sharedSyncInFlight = false;

export async function syncSharedPosts() {
  if (sharedSyncInFlight) return;
  if (!localStore.getSnapshot().ready) return;
  sharedSyncInFlight = true;
  try {
    await refreshSession();
    const generation = sessionGeneration;
    const posts = await sharedApiRequest<LocalPost[]>("/api/posts");
    if (generation !== sessionGeneration) return;
    const saved = new Set(localStore.getSnapshot().posts.filter((post) => post.saved).map((post) => post.id));
    localStore.replacePostsFromServer(posts.map((post) => ({ ...post, saved: saved.has(post.id) })));
  } catch (error) {
    serverUser = null;
    localStore.setServerIdentity(guest, null);
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось загрузить публикации из общей базы.");
  } finally {
    sharedSyncInFlight = false;
  }
}

export async function publishSharedPost(input: {
  text: string;
  image?: string;
  poll?: { question: string; options: string[]; durationHours: number; multiple: boolean };
  isAnonymous: boolean;
  city?: string;
}) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try {
    const poll = input.poll ? {
      question: input.poll.question,
      options: input.poll.options,
      multiple: input.poll.multiple,
      durationHours: input.poll.durationHours,
      votes: input.poll.options.map(() => 0),
      voted: [],
      closesAt: Date.now() + input.poll.durationHours * 60 * 60 * 1000,
    } : undefined;
    await sharedApiRequest("/api/posts", {
      method: "POST",
      body: JSON.stringify({ ...input, poll }),
    });
    await syncSharedPosts();
    return true;
  } catch (error) {
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить публикацию.");
    return false;
  }
}

export async function voteSharedPoll(postId: number, choices: number[]) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try {
    await sharedApiRequest(`/api/posts/${postId}/poll`, { method: "POST", body: JSON.stringify({ choices }) });
    await syncSharedPosts();
    return true;
  } catch (error) {
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить голос.");
    return false;
  }
}

export function toggleSharedLike(postId: number, liked?: boolean) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  const before = localStore.getSnapshot().posts.find((post) => post.id === postId);
  const nextLiked = liked ?? (before ? !before.liked : undefined);
  if (nextLiked === undefined) return false;
  void sharedApiRequest(`/api/posts/${postId}/likes`, {
    method: "POST",
    body: JSON.stringify({  liked: nextLiked }),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось обновить лайк.");
  });
  return true;
}

export async function addSharedComment(postId: number, text: string, isAnonymous: boolean, parentId?: string) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try {
  await sharedApiRequest(`/api/posts/${postId}/comments`, {
    method: "POST",
    body: JSON.stringify({ text, isAnonymous, parentId }),
  });
  await syncSharedPosts();
  return true;
  } catch (error: unknown) {
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить комментарий.");
    return false;
  }
}

export function deleteSharedComment(postId: number, index: number, expectedComments?: readonly LocalComment[]) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  const post = localStore.getSnapshot().posts.find((entry) => entry.id === postId);
  const comment = expectedComments?.[index] ?? post?.comments[index];
  if (!comment) return false;
  return sharedApiRequest(`/api/posts/${postId}/comments`, {
    method: "DELETE",
    body: JSON.stringify({  commentId: comment.id }),
  }).then(async () => { await syncSharedPosts(); return true; }).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось удалить комментарий.");
    return false;
  });
}

export async function editSharedComment(postId: number, commentId: string, text: string) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  try {
    await sharedApiRequest(`/api/posts/${postId}/comments`, { method: "PATCH", body: JSON.stringify({ commentId, text: text.trim() }) });
    await syncSharedPosts();
    return true;
  } catch (error) {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось изменить комментарий.");
    return false;
  }
}

export function deleteSharedPost(postId: number) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  void sharedApiRequest(`/api/posts/${postId}`, {
    method: "DELETE",
    body: JSON.stringify({}),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось удалить публикацию.");
  });
  return true;
}

export function editSharedPost(postId: number, text: string) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  void sharedApiRequest(`/api/posts/${postId}`, {
    method: "PATCH",
    body: JSON.stringify({  text: text.trim() }),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить изменения публикации.");
  });
  return true;
}

function onStorage(event: StorageEvent) {
  if (event.key === null || event.key === LOCAL_STORAGE_KEY || LEGACY_STORAGE_KEYS.includes(event.key)) localStore.reload();
}
function subscribe(listener: () => void) {
  const unsubscribe = localStore.subscribe(listener);
  if (subscribers++ === 0) {
    window.addEventListener("storage", onStorage);
    localStore.reload();
    void syncSharedPosts();
    sharedSyncTimer = window.setInterval(() => { void syncSharedPosts(); }, 3000);
  }
  return () => {
    unsubscribe();
    if (--subscribers === 0) {
      window.removeEventListener("storage", onStorage);
      if (sharedSyncTimer !== undefined) window.clearInterval(sharedSyncTimer);
      sharedSyncTimer = undefined;
    }
  };
}

export function useLocalData() {
  return useSyncExternalStore(subscribe, localStore.getSnapshot, () => EMPTY_LOCAL_SNAPSHOT);
}

export const {
  createLocalPost, toggleLocalLike, voteLocalPoll, deleteLocalPost, editLocalPost,
  addLocalComment, deleteLocalComment, setLocalPinned,
} = localStore;

export function toggleLocalSaved(postId: number) {
  if (!serverUser) { window.location.assign("/profile"); return false; }
  return localStore.toggleLocalSaved(postId);
}

export async function saveLocalProfile(profile: import("./local-state").LocalProfile) {
  return updateProfile(profile);
}
export async function saveLocalAvatar(avatar: string | null) { return updateProfile({ avatar }); }
async function updateProfile(data: object) {
  try {
    await sharedApiRequest("/api/auth/me", { method: "PATCH", body: JSON.stringify(data) });
    await refreshSession();
    return true;
  } catch (error) { localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить профиль."); return false; }
}
