"use client";

import { useLocalData, toggleLocalSaved, toggleSharedLike, addSharedComment, deleteSharedComment, type LocalPost } from "./data/local-store";

export function usePostInteractions(postId: number, fallbackPost?: LocalPost) {
  const snapshot = useLocalData();
  const post = snapshot.posts.find((entry) => entry.id === postId) ?? fallbackPost;
  const comments = post?.comments ?? [];
  return {
    likes: post?.likes ?? 0, isLiked: post?.liked ?? false, isSaved: post?.saved ?? false,
    comments, error: snapshot.error,
    toggleLike: () => toggleSharedLike(postId, !post?.liked), toggleSave: () => toggleLocalSaved(postId),
    addComment: (text: string, isAnonymous: boolean) => addSharedComment(postId, text, isAnonymous), deleteComment: (index: number) => deleteSharedComment(postId, index, comments),
  };
}
