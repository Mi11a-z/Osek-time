"use client";

import { useState } from "react";
import { sharedApiRequest } from "@/src/lib/shared-api";

export type BlockDetails = { reason: string; duration: string };

export function BlockUserDialog({ username, onClose, onBlocked }: { username: string; onClose: () => void; onBlocked?: () => void }) {
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("7d");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await sharedApiRequest("/api/admin/moderation", { method: "POST", body: JSON.stringify({ action: "block-user", username, reason, duration }) });
      onBlocked?.();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось заблокировать аккаунт.");
    } finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgb(0_0_0/0.45)] p-4" onClick={onClose}>
    <section role="dialog" aria-modal="true" aria-labelledby="block-user-title" className="w-full max-w-md rounded-[var(--radii-panel)] bg-surface p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
      <h2 id="block-user-title" className="m-0 font-display text-xl">Заблокировать @{username}</h2>
      <label className="mt-5 block text-sm font-semibold">Срок блокировки
        <select value={duration} onChange={(event) => setDuration(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-3 text-ink">
          <option value="1h">1 час</option><option value="1d">1 день</option><option value="7d">7 дней</option><option value="30d">30 дней</option><option value="forever">Бессрочно</option>
        </select>
      </label>
      <label className="mt-4 block text-sm font-semibold">Причина блокировки
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={100} rows={3} placeholder="Укажите причину для истории модерации" className="mt-2 w-full resize-y rounded-xl border border-line bg-surface px-3 py-3 text-ink" />
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-coral-deep">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-line px-4 py-2">Отмена</button>
        <button type="button" onClick={() => void submit()} disabled={busy || !reason.trim()} className="rounded-full border-0 bg-coral px-5 py-2 font-semibold text-on-coral disabled:opacity-50">{busy ? "Блокируем…" : "Заблокировать"}</button>
      </div>
    </section>
  </div>;
}
