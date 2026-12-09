"use client";

import { useSyncExternalStore } from "react";
import { getSessionUser } from "./data/local-store";
import type { LocalSnapshot, LocalPost } from "./data/local-store";
import type { Post } from "./data/posts";
import { sharedApiRequest } from "./lib/shared-api";

export type Role = "user" | "moderator" | "admin";
export function canViewAccountReports(role: Role) { return role === "admin" || role === "moderator"; }
export type ReportReason = "spam" | "abuse" | "hate" | "violence" | "illegal" | "personal" | "other";
export const reportReasons: { id: ReportReason; label: string; hint: string }[] = [
  { id: "spam", label: "Спам или реклама", hint: "Навязчивая реклама, мошенничество, ссылки на сторонние ресурсы." },
  { id: "abuse", label: "Оскорбления и травля", hint: "Унижение, угрозы или преследование конкретного человека." },
  { id: "hate", label: "Разжигание вражды", hint: "Ненависть по национальности, религии, полу и другим признакам." },
  { id: "violence", label: "Насилие и опасный контент", hint: "Призывы к насилию, самоповреждению, жестокие сцены." },
  { id: "illegal", label: "Незаконная деятельность", hint: "Продажа запрещённого, призывы к противоправным действиям." },
  { id: "personal", label: "Личные данные", hint: "Публикация чужих телефонов, адресов, документов без согласия." },
  { id: "other", label: "Другое", hint: "Опишите проблему своими словами." },
];
export type ReportStatus = "new" | "resolved" | "dismissed";
export type NewReport = { postId: number; postText: string; postAuthor: string; authorId: string | null; reason: ReportReason; details: string };
export type Report = NewReport & { accountUsername?: string; localAccount?: boolean; id: string; reporter: string; createdAt: number; status: ReportStatus; resolution?: string };
export type ModerationEvent = { id: string; createdAt: number; action: "report_received" | "report_dismissed" | "post_removed" | "post_restored" | "user_blocked" | "user_unblocked"; targetId?: string | null; targetLabel?: string; postId?: number; reportId?: string; reason?: ReportReason; postText?: string; description: string };
export type BannedAccount = { username: string; displayName: string; bannedUntil: number | null; reason: string };
type Snapshot = { ready: boolean; role: Role; reports: Report[]; history: ModerationEvent[]; removed: number[]; blocked: string[]; bannedUsers: BannedAccount[] };
const EMPTY: Snapshot = { ready: false, role: "user", reports: [], history: [], removed: [], blocked: [], bannedUsers: [] };
let snapshot = EMPTY;
let loading = false;
let roleOverride: Role | null = null;
const listeners = new Set<() => void>();
function emit() { listeners.forEach((listener) => listener()); }

async function refreshModeration() {
  if (loading) return;
  loading = true;
  try {
    const user = getSessionUser();
    const role = (user?.role.toLowerCase() as Role | undefined) ?? "user";
    if (role !== "admin") {
      snapshot = { ...EMPTY, ready: true, role: roleOverride ?? role };
      emit();
      return;
    }
    const data = await sharedApiRequest<Omit<Snapshot, "ready" | "role">>("/api/admin/moderation");
    snapshot = { ready: true, role: roleOverride ?? role, reports: data.reports, removed: data.removed, blocked: data.blocked, bannedUsers: data.bannedUsers ?? [], history: data.history };
    emit();
  } catch {
    snapshot = { ...EMPTY, ready: true, role: (getSessionUser()?.role.toLowerCase() as Role | undefined) ?? "user" };
    emit();
  } finally { loading = false; }
}

function getSnapshot() {
  const actualRole = (getSessionUser()?.role.toLowerCase() as Role | undefined) ?? "user";
  if (!snapshot.ready || snapshot.role !== (roleOverride ?? actualRole)) void refreshModeration();
  return snapshot;
}
function subscribe(listener: () => void) { listeners.add(listener); void refreshModeration(); return () => { listeners.delete(listener); }; }
function getServerSnapshot() { return EMPTY; }
export function useModeration(): Snapshot { return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot); }

export function roleForCode(_code: string): Role | null { return null; }
export function setRole(role: Role) { roleOverride = role; snapshot = { ...snapshot, role }; emit(); }
export function addReport(_input: NewReport, _persistedId?: string) { void refreshModeration(); }
export function dismissReport(_id: string) { void refreshModeration(); }
export function removePost(_postId: number, _context?: { authorId?: string | null; author?: string; postText?: string }) { void refreshModeration(); }
export function restorePost(_postId: number) { void refreshModeration(); }
export function blockUser(_authorId: string, _targetLabel?: string) { void refreshModeration(); }
export function unblockUser(_authorId: string) { void refreshModeration(); }

export function adminPostUsername(post: Post | LocalPost | undefined, _local?: LocalSnapshot): string | null {
  if (!post) return null;
  if ("isOwn" in post && post.isOwn) return post.authorUsername ?? null;
  return post.authorUsername || (post.named ? post.author : null);
}
export function reportAccountUsername(report: Report, local: LocalSnapshot): string | null {
  if (report.accountUsername) return report.accountUsername;
  const post = local.posts.find((entry) => entry.id === report.postId);
  if (post?.isOwn) return local.profile.username;
  return report.authorId;
}
export function accountReports(reports: Report[], username: string, local: LocalSnapshot) {
  const target = username.toLowerCase();
  return reports.filter((report) => report.localAccount ? target === local.profile.username.toLowerCase() : (report.accountUsername ?? report.authorId)?.toLowerCase() === target);
}
