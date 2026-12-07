"use client";

import { useSyncExternalStore } from "react";
import { sharedApiRequest } from "../lib/shared-api";

export type FollowGraph = Record<string, string[]>;

const EMPTY_FOLLOW_GRAPH: FollowGraph = {};
let graph: FollowGraph = EMPTY_FOLLOW_GRAPH;
let loaded = false;
let loading = false;
let refreshPending = false;
let mutationVersion = 0;
const listeners = new Set<() => void>();

function emit() { listeners.forEach((listener) => listener()); }

async function loadGraph(force = false) {
  if (typeof window === "undefined") return;
  if (loading) { if (force) refreshPending = true; return; }
  if (loaded && !force) return;
  loading = true;
  const version = mutationVersion;
  try {
    const result = await sharedApiRequest<{ graph: FollowGraph }>("/api/follows");
    if (version === mutationVersion) {
      graph = result.graph && typeof result.graph === "object" ? result.graph : {};
      loaded = true;
      emit();
    }
  } catch {
    if (version === mutationVersion) { loaded = true; emit(); }
  } finally {
    loading = false;
    if (refreshPending) { refreshPending = false; void loadGraph(true); }
  }
}

function getSnapshot() {
  if (!loaded && !loading) void loadGraph();
  return graph;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadGraph(true);
  return () => { listeners.delete(listener); };
}

export function setFollowing(source: string, target: string, follow: boolean) {
  const from = source.toLowerCase();
  const to = target.toLowerCase();
  if (!from) { if (typeof window !== "undefined") window.location.assign("/profile"); return; }
  if (!to || from === to) return;

  const previous = graph;
  const next = new Set(graph[from] ?? []);
  if (follow) next.add(to); else next.delete(to);
  const version = ++mutationVersion;
  graph = { ...graph, [from]: [...next] };
  loaded = true;
  emit();

  void sharedApiRequest("/api/follows", { method: "POST", body: JSON.stringify({ username: to, follow }) })
    .then(() => { void loadGraph(true); })
    .catch((error) => {
      if (version === mutationVersion) { graph = previous; emit(); }
      if (typeof window !== "undefined") window.alert(error instanceof Error ? error.message : "Не удалось обновить подписку.");
    });
}

export function useFollowGraph() {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_FOLLOW_GRAPH);
}

export function followersOf(value: FollowGraph, username: string) {
  const target = username.toLowerCase();
  return Object.entries(value).filter(([, following]) => following.includes(target)).map(([follower]) => follower);
}
