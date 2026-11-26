"use client";

import { useSyncExternalStore } from "react";
import { createLocalStore, EMPTY_LOCAL_SNAPSHOT, LEGACY_STORAGE_KEYS, LOCAL_STORAGE_KEY } from "./local-state";
import { sharedApiRequest } from "../lib/shared-api";
export type { LocalComment, LocalPost, LocalProfile, LocalSnapshot } from "./local-state";
import type { LocalComment, LocalPost } from "./local-state";

export const localStore = createLocalStore(() => window.localStorage);
export const getLocalSnapshot = localStore.getSnapshot;
let subscribers = 0;
let sharedSyncTimer: number | undefined;
let sharedSyncInFlight = false;

export async function syncSharedPosts() {
  if (sharedSyncInFlight) return;
  const current = localStore.getSnapshot();
  if (!current.ready) return;
  sharedSyncInFlight = true;
  try {
    const query = new URLSearchParams({ username: current.profile.username });
    const posts = await sharedApiRequest<LocalPost[]>(`/api/posts?${query.toString()}`);
    const saved = new Set(current.posts.filter((post) => post.saved).map((post) => post.id));
    localStore.replacePostsFromServer(posts.map((post) => ({ ...post, saved: saved.has(post.id) })));
  } catch (error) {
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось загрузить публикации из общей базы.");
  } finally {
    sharedSyncInFlight = false;
  }
}

function identity() {
  const { profile } = localStore.getSnapshot();
  return { username: profile.username, displayName: profile.name, city: profile.city };
}

export async function publishSharedPost(input: {
  text: string;
  image?: string;
  poll?: { question: string; options: string[]; durationHours: number; multiple: boolean };
  isAnonymous: boolean;
  city?: string;
}) {
  try {
    const poll = input.poll ? {
      question: input.poll.question,
      options: input.poll.options,
      multiple: input.poll.multiple,
      votes: input.poll.options.map(() => 0),
      voted: [],
      closesAt: Date.now() + input.poll.durationHours * 60 * 60 * 1000,
    } : undefined;
    await sharedApiRequest("/api/posts", {
      method: "POST",
      body: JSON.stringify({ ...input, poll, ...identity() }),
    });
    await syncSharedPosts();
    return true;
  } catch (error) {
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить публикацию.");
    return false;
  }
}

export function toggleSharedLike(postId: number) {
  const before = localStore.getSnapshot().posts.find((post) => post.id === postId);
  if (!before || !localStore.toggleLocalLike(postId)) return false;
  const liked = !before.liked;
  void sharedApiRequest(`/api/posts/${postId}/likes`, {
    method: "POST",
    body: JSON.stringify({ ...identity(), liked }),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось обновить лайк.");
  });
  return true;
}

export function addSharedComment(postId: number, text: string, isAnonymous: boolean) {
  if (!localStore.addLocalComment(postId, text, isAnonymous)) return false;
  void sharedApiRequest(`/api/posts/${postId}/comments`, {
    method: "POST",
    body: JSON.stringify({ ...identity(), text, isAnonymous }),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось сохранить комментарий.");
  });
  return true;
}

export function deleteSharedComment(postId: number, index: number, expectedComments?: readonly LocalComment[]) {
  const post = localStore.getSnapshot().posts.find((entry) => entry.id === postId);
  const comment = post?.comments[index];
  if (!comment || !localStore.deleteLocalComment(postId, index, expectedComments)) return false;
  void sharedApiRequest(`/api/posts/${postId}/comments`, {
    method: "DELETE",
    body: JSON.stringify({ ...identity(), commentId: comment.id }),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось удалить комментарий.");
  });
  return true;
}

export function deleteSharedPost(postId: number) {
  const post = localStore.getSnapshot().posts.find((entry) => entry.id === postId);
  if (!post?.isOwn || !localStore.deleteLocalPost(postId)) return false;
  void sharedApiRequest(`/api/posts/${postId}`, {
    method: "DELETE",
    body: JSON.stringify(identity()),
  }).then(syncSharedPosts).catch(async (error: unknown) => {
    await syncSharedPosts();
    localStore.setExternalError(error instanceof Error ? error.message : "Не удалось удалить публикацию.");
  });
  return true;
}

export function editSharedPost(postId: number, text: string) {
  if (!localStore.editLocalPost(postId, text)) return false;
  void sharedApiRequest(`/api/posts/${postId}`, {
    method: "PATCH",
    body: JSON.stringify({ ...identity(), text: text.trim() }),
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
  createLocalPost, toggleLocalLike, toggleLocalSaved, voteLocalPoll, deleteLocalPost, editLocalPost,
  addLocalComment, deleteLocalComment, saveLocalProfile, saveLocalAvatar, setLocalPinned,
} = localStore;
