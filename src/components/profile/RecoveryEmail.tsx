"use client";
import { useState, type FormEvent } from "react";
import { getSessionUser, refreshSession } from "../../data/local-store";
import { sharedApiRequest } from "../../lib/shared-api";

export function RecoveryEmail() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const current = getSessionUser()?.recoveryEmail;
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setMessage("");
    try {
      await sharedApiRequest("/api/auth/recovery-email", { method: "POST", body: JSON.stringify({ email, password }) });
      setPassword(""); await refreshSession();
      setMessage("Письмо отправлено. Откройте ссылку и подтвердите почту, оставаясь в этом аккаунте.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Не удалось отправить письмо."); }
    finally { setBusy(false); }
  }
  return <section className="mt-4 rounded-2xl border border-line bg-surface p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="m-0 font-bold">Восстановление аккаунта</h2><p className="mb-0 mt-1 text-sm text-muted">{current ? `Подтверждённая почта: ${current}` : "Привяжите почту, чтобы восстановить забытый пароль."}</p></div><button type="button" onClick={() => { setOpen(!open); setPassword(""); setMessage(""); }} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-coral">{open ? "Закрыть" : current ? "Изменить почту" : "Добавить почту"}</button></div>{open && <form onSubmit={submit} className="mt-4 grid gap-3"><label className="grid gap-1 text-sm">Почта<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="rounded-xl border border-line bg-surface p-3 text-ink" /></label><label className="grid gap-1 text-sm">Текущий пароль<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="rounded-xl border border-line bg-surface p-3 text-ink" /></label>{message && <p role="status" className="m-0 text-sm text-coral-deep">{message}</p>}<button disabled={busy} className="justify-self-start rounded-full bg-coral px-5 py-2 font-bold text-on-coral disabled:opacity-50">{busy ? "Отправляем…" : "Подтвердить почту"}</button></form>}</section>;
}
