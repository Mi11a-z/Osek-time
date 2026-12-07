"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sharedApiRequest } from "../../../lib/shared-api";
import { BackHeader } from "../../../components/ui/BackHeader";

type Report = { id: string; reason: string; createdAt: string; reporter: string; sender: string; text: string; messageCreatedAt: string };
export default function MessageReportsPage() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { let cancelled = false; sharedApiRequest<{ reports: Report[] }>("/api/admin/message-reports").then((data) => { if (!cancelled) setReports(data.reports); }).catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Не удалось загрузить жалобы."); }); return () => { cancelled = true; }; }, []);
  return <main className="mx-auto max-w-3xl px-4 py-6"><BackHeader prefix="pd" /><Link href="/admin" className="text-sm text-muted">← В админ-панель</Link><h1 className="mt-5 font-display text-3xl font-bold">Жалобы на сообщения</h1><p className="mt-2 text-sm text-muted">Здесь показаны только сообщения, на которые пожаловались.</p>{error ? <p role="alert" className="mt-6 text-coral-deep">{error}</p> : !reports ? <p className="mt-6 text-muted">Загрузка…</p> : !reports.length ? <p className="mt-6 rounded-xl border border-line bg-surface p-6 text-muted">Жалоб пока нет.</p> : <ul className="mt-6 grid list-none gap-3 p-0">{reports.map((report) => <li key={report.id} className="rounded-xl border border-line bg-surface p-5"><p className="m-0 text-sm text-muted">От @{report.reporter} · сообщение от @{report.sender}</p><p className="mt-3 whitespace-pre-wrap break-words">{report.text}</p><p className="mt-3 text-sm"><strong>Причина:</strong> {report.reason}</p><time dateTime={report.createdAt} className="mt-2 block text-xs text-muted">{report.createdAt.replace("T", " ").slice(0, 16)} UTC</time></li>)}</ul>}</main>;
}
