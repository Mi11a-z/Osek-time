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
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busyRef.current) return; busyRef.current = true; setBusy(true); setMessage("");
    try {
      await sharedApiRequest(`/api/auth/${register ? "register" : "login"}`, { method: "POST", body: JSON.stringify({ username, password, ...(register ? { email: email.trim() } : {}) }) });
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
      {register && <label className="grid gap-2 text-sm">Электронная почта<input type="email" required autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className="rounded-xl border border-line p-3" /></label>}
      <label className="grid gap-2 text-sm">Ник<input required autoComplete="username" pattern="[A-Za-z0-9_.]{3,20}" minLength={3} maxLength={20} value={username} onChange={e => setUsername(e.target.value)} className="rounded-xl border border-line p-3" /></label>
      <p className="text-xs text-muted">3–20 латинских букв, цифр, точек или _</p>
      <div className="grid gap-2 text-sm">
        <label htmlFor="auth-password">Пароль</label>
        <div className="relative">
          <input id="auth-password" required type={showPassword ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"} minLength={12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-line p-3 pr-16" />
          <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"} aria-pressed={showPassword} title={showPassword ? "Скрыть пароль" : "Показать пароль"} className="absolute right-10 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              {showPassword ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 002.8 2.8" /><path d="M9.9 5.2A11 11 0 0121 12a11.8 11.8 0 01-3 4.3M6.2 6.2A12 12 0 013 12s3 7 9 7a9.7 9.7 0 004.1-.9" /></> : <><path d="M2.5 12s3.2-7 9.5-7 9.5 7 9.5 7-3.2 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></>}
            </svg>
          </button>
        </div>
      </div>
      <p className="text-xs text-muted">От 12 до 128 символов. Можно использовать длинную фразу.</p>
      {message && <p role="status" className="text-sm text-coral-deep">{message}</p>}
      {busy && <WaitingForServer label={register ? "Аккаунт создаётся…" : "Выполняется вход…"} />}
      <button disabled={busy} className="rounded-full bg-coral p-3 font-bold text-on-coral disabled:opacity-50">{busy ? "Подождите…" : register ? "Зарегистрироваться" : "Войти"}</button>
      {!register && <Link href="/recover" className="text-center text-sm text-muted underline">Забыли пароль?</Link>}
      <button type="button" disabled={busy} onClick={() => { setRegister(!register); setMessage(""); setPassword(""); setShowPassword(false); }} className="text-sm underline">{register ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}</button>
    </form>
    <Link href="/" className="mt-5 block text-sm text-muted">← Вернуться в ленту</Link>
  </main>;
}
