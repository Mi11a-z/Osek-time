"use client";

import { useLocalData, toggleLocalSaved, toggleSharedLike, addSharedComment, deleteSharedComment, editSharedComment, type LocalPost } from "./data/local-store";

export function usePostInteractions(postId: number, fallbackPost?: LocalPost) {
  const snapshot = useLocalData();
  const post = snapshot.posts.find((entry) => entry.id === postId) ?? fallbackPost;
  const comments = post?.comments ?? [];
  return {
    likes: post?.likes ?? 0, isLiked: post?.liked ?? false, isSaved: post?.saved ?? false,
    comments, error: snapshot.error,
    toggleLike: () => toggleSharedLike(postId, !post?.liked), toggleSave: () => toggleLocalSaved(postId),
    addComment: (text: string, isAnonymous: boolean, parentId?: string) => addSharedComment(postId, text, isAnonymous, parentId), deleteComment: (index: number) => deleteSharedComment(postId, index, comments),
    editComment: (commentId: string, text: string) => editSharedComment(postId, commentId, text),
  };
}
