"use client";

import { useLocalData, toggleLocalSaved, toggleSharedLike, addSharedComment, deleteSharedComment } from "./data/local-store";

export function usePostInteractions(postId: number) {
  const snapshot = useLocalData();
  const post = snapshot.posts.find((entry) => entry.id === postId);
  const comments = post?.comments ?? [];
  return {
    likes: post?.likes ?? 0, isLiked: post?.liked ?? false, isSaved: post?.saved ?? false,
    comments, error: snapshot.error,
    toggleLike: () => toggleSharedLike(postId), toggleSave: () => toggleLocalSaved(postId),
    addComment: (text: string, isAnonymous: boolean) => addSharedComment(postId, text, isAnonymous), deleteComment: (index: number) => deleteSharedComment(postId, index, comments),
  };
}
