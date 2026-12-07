"use client";

import { useEffect } from "react";

const oldKeys = [
  "osek-local-v1",
  "osek-posts",
  "osek-profile",
  "osek-avatar",
  "osek-saved-posts",
  "osek-follow-graph-v1",
  "osek-moderation",
  "osek-post-views",
  "osek-seen-comment-notifications",
  "osek-search-history-v1",
  "osek-time-theme",
];

export function LegacyBrowserDataCleanup() {
  useEffect(() => {
    try {
      for (const key of oldKeys) window.localStorage.removeItem(key);
      for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = window.sessionStorage.key(index);
        if (key?.startsWith("osek-viewed-")) window.sessionStorage.removeItem(key);
      }
    } catch {
      // App data is loaded from MySQL even if this browser cleanup is unavailable.
    }
  }, []);
  return null;
}
