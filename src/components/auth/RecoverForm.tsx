"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { sharedApiRequest } from "../../lib/shared-api";

export function RecoverForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [linkMode, setLinkMode] = useState<"request" | "verify" | "reset">("request");
  const [token, setToken] = useState("");
  const [initialized, setInitialized] = useState(false);
  // The URL fragment stays in the browser and is not part of the page request.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const mode = new URLSearchParams(window.location.search).get("mode");
      const fragment = window.location.hash.slice(1);
      setLinkMode(mode === "verify" && fragment ? "verify" : mode === "reset" && fragment ? "reset" : "request");
      setToken(fragment);
      setInitialized(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy || !initialized) return;
    if (linkMode === "reset" && password !== confirm) { setMessage("Пароли не совпадают."); return; }
    setBusy(true); setMessage("");
    try {
      if (linkMode === "request") await sharedApiRequest("/api/auth/recovery-request", { method: "POST", body: JSON.stringify({ username }) });
      else await sharedApiRequest("/api/auth/recovery-confirm", { method: "POST", body: JSON.stringify({ token, ...(linkMode === "reset" ? { password } : {}) }) });
      setPassword(""); setConfirm(""); setToken(""); setDone(true);
      if (linkMode !== "request") window.history.replaceState(null, "", "/recover");
      setMessage(linkMode === "request" ? "Если к этому аккаунту привязана подтверждённая почта, на неё придёт письмо. Проверьте также папку «Спам»." : linkMode === "verify" ? "Почта подтверждена и привязана к аккаунту." : "Пароль изменён. Войдите с новым паролем.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Не удалось выполнить запрос."); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-md px-5 py-12"><Link href="/" className="font-display text-4xl font-bold">Osek Time</Link><form onSubmit={submit} className="mt-8 grid gap-4 rounded-3xl border border-line bg-surface p-7"><h1 className="font-display text-2xl font-bold">{linkMode === "verify" ? "Подтверждение почты" : "Восстановление пароля"}</h1>{!done && linkMode === "request" && <><p className="text-sm text-muted">Укажите ник. Мы отправим ссылку на подтверждённую почту, привязанную к аккаунту.</p><label className="grid gap-2 text-sm">Ник<input required minLength={3} maxLength={20} pattern="[A-Za-z0-9_.]{3,20}" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="rounded-xl border border-line bg-surface p-3 text-ink" /></label></>}{!done && linkMode === "verify" && <p className="text-sm text-muted">Войдите в тот же аккаунт, из которого вы запрашивали подтверждение.</p>}{!done && linkMode === "reset" && <><label className="grid gap-2 text-sm">Новый пароль<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="rounded-xl border border-line bg-surface p-3 text-ink" /></label><label className="grid gap-2 text-sm">Повторите пароль<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="rounded-xl border border-line bg-surface p-3 text-ink" /></label></>}{message && <p role="status" className="text-sm text-coral-deep">{message}</p>}{!done && <button disabled={busy} className="rounded-full bg-coral p-3 font-bold text-on-coral disabled:opacity-50">{busy ? "Подождите…" : linkMode === "verify" ? "Подтвердить почту" : linkMode === "reset" ? "Изменить пароль" : "Отправить ссылку"}</button>}<Link href="/profile" className="text-sm text-muted underline">Вернуться к аккаунту</Link></form></main>;
}
