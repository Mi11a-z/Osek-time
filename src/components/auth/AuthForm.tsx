"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { sharedApiRequest } from "../../lib/shared-api";
import { refreshSession, syncSharedPosts, getSessionUser } from "../../data/local-store";
import { WaitingForServer } from "../ui/WaitingForServer";

export function AuthForm() {
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busyRef.current) return; busyRef.current = true; setBusy(true); setMessage("");
    try {
      await sharedApiRequest(`/api/auth/${register ? "register" : "login"}`, { method: "POST", body: JSON.stringify({ username, password }) });
      setPassword("");
      if (register) { setRegister(false); setMessage("Аккаунт создан. Введите пароль, чтобы войти."); }
      else {
        await refreshSession();
        if (!getSessionUser()) throw new Error("Браузер не сохранил сессию. Откройте весь сайт по HTTPS-адресу Tailscale и войдите там.");
        await syncSharedPosts();
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Не удалось войти."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  return <main className="mx-auto max-w-md px-5 py-12">
    <Link href="/" className="font-display text-4xl font-bold">Osek Time</Link>
    <form onSubmit={submit} className="mt-8 grid gap-5 rounded-3xl border border-line bg-surface p-7">
      <h1 className="font-display text-2xl font-bold">{register ? "Создать аккаунт" : "С возвращением"}</h1>
      <label className="grid gap-2 text-sm">Ник<input required autoComplete="username" pattern="[A-Za-z0-9_.]{3,20}" minLength={3} maxLength={20} value={username} onChange={e => setUsername(e.target.value)} className="rounded-xl border border-line p-3" /></label>
      <p className="text-xs text-muted">3–20 латинских букв, цифр, точек или _</p>
      <label className="grid gap-2 text-sm">Пароль<input required type="password" autoComplete={register ? "new-password" : "current-password"} minLength={12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} className="rounded-xl border border-line p-3" /></label>
      <p className="text-xs text-muted">От 12 до 128 символов. Можно использовать длинную фразу.</p>
      {message && <p role="status" className="text-sm text-coral-deep">{message}</p>}
      {busy && <WaitingForServer label={register ? "Аккаунт создаётся…" : "Выполняется вход…"} />}
      <button disabled={busy} className="rounded-full bg-coral p-3 font-bold text-on-coral disabled:opacity-50">{busy ? "Подождите…" : register ? "Зарегистрироваться" : "Войти"}</button>
      {!register && <Link href="/recover" className="text-center text-sm text-muted underline">Забыли пароль?</Link>}
      <button type="button" disabled={busy} onClick={() => { setRegister(!register); setMessage(""); setPassword(""); }} className="text-sm underline">{register ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}</button>
    </form>
    <Link href="/" className="mt-5 block text-sm text-muted">← Вернуться в ленту</Link>
  </main>;
}
