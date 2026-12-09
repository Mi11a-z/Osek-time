"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sharedApiRequest } from "../../../lib/shared-api";
import { BackHeader } from "../../../components/ui/BackHeader";

type Report = { id: string; reason: string; createdAt: string; reporter: string; sender: string; text: string; messageCreatedAt: string };

function MessageReports() {
  const params = useSearchParams();
  const username = params.get("username")?.trim().toLowerCase() ?? "";
  const [result, setResult] = useState<{ username: string; reports?: Report[]; error?: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const query = username ? `?username=${encodeURIComponent(username)}` : "";
    void sharedApiRequest<{ reports: Report[] }>(`/api/admin/message-reports${query}`, { signal: controller.signal })
      .then(({ reports }) => { if (!controller.signal.aborted) setResult({ username, reports }); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setResult({ username, error: cause instanceof Error ? cause.message : "Не удалось загрузить жалобы." }); });
    return () => controller.abort();
  }, [username]);

  const current = result?.username === username ? result : null;
  return <main className="mx-auto max-w-3xl px-4 py-6">
    <BackHeader prefix="pd" />
    <Link href={username ? `/user/${encodeURIComponent(username)}` : "/admin"} className="text-sm text-muted hover:text-coral-deep">← {username ? "В профиль" : "В админ-панель"}</Link>
    <h1 className="mt-5 font-display text-3xl font-bold">{username ? `Жалобы на сообщения @${username}` : "Жалобы на сообщения"}</h1>
    <p className="mt-2 text-sm text-muted">Здесь показаны только сообщения, на которые пожаловались.</p>
    {username && <Link href="/admin/message-reports" className="mt-3 inline-block text-sm font-semibold text-coral-deep hover:underline">Все жалобы на сообщения →</Link>}
    {current?.error ? <p role="alert" className="mt-6 text-coral-deep">{current.error}</p> : !current?.reports ? <p role="status" className="mt-6 text-muted">Загрузка…</p> : !current.reports.length ? <p className="mt-6 rounded-xl border border-line bg-surface p-6 text-muted">{username ? "На сообщения этого пользователя жалоб пока нет." : "Жалоб пока нет."}</p> : <ul className="mt-6 grid list-none gap-3 p-0">{current.reports.map((report) => <li key={report.id} className="rounded-xl border border-line bg-surface p-5"><p className="m-0 text-sm text-muted">От @{report.reporter} · сообщение от @{report.sender}</p><p className="mt-3 whitespace-pre-wrap break-words">{report.text}</p><p className="mt-3 text-sm"><strong>Причина:</strong> {report.reason}</p><time dateTime={report.createdAt} className="mt-2 block text-xs text-muted">{report.createdAt.replace("T", " ").slice(0, 16)} UTC</time></li>)}</ul>}
  </main>;
}

export default function MessageReportsPage() {
  return <Suspense fallback={<main className="mx-auto max-w-3xl px-4 py-6"><BackHeader prefix="pd" /><p role="status" className="mt-6 text-muted">Загрузка…</p></main>}><MessageReports /></Suspense>;
}
