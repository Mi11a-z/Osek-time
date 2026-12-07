"use client";

import { useEffect } from "react";
import { useLocalData, syncSharedPosts } from "./data/local-store";
import { sharedApiRequest } from "./lib/shared-api";

export function usePostViews(postId: number, countView = false) {
  const { posts } = useLocalData();
  const post = posts.find((entry) => entry.id === postId);

  useEffect(() => {
    if (!countView || !post) return;
    void sharedApiRequest(`/api/posts/${postId}/views`, { method: "POST", body: "{}" })
      .then(syncSharedPosts)
      .catch(() => undefined);
  }, [postId, countView, Boolean(post)]);

  return post?.views ?? 0;
}
