"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocalData } from "../../data/local-store";
import { sharedApiRequest } from "../../lib/shared-api";
import { Icon } from "../ui/Icon";

export function MessagesLink() {
  const { profile } = useLocalData();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!profile.username || document.visibilityState !== "visible") return;
      try {
        const result = await sharedApiRequest<{ conversations: { unread: number }[] }>("/api/messages");
        if (!cancelled) setCount(result.conversations.reduce((sum, item) => sum + item.unread, 0));
      } catch { if (!cancelled) setCount(0); }
    };
    const timer = window.setInterval(() => void load(), 15000);
    const start = window.setTimeout(() => { if (!profile.username) setCount(0); else void load(); }, 0);
    const onVisible = () => { void load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; clearTimeout(start); clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [profile.username]);
  return <Link href="/messages" aria-label={count ? `Сообщения, непрочитанных: ${count}` : "Сообщения"} title="Сообщения" className="relative grid size-14 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink hover:border-coral hover:text-coral-deep max-[480px]:size-11"><Icon name="comment" className="size-5" />{count > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-coral px-1 text-[10px] font-bold text-on-coral">{count > 99 ? "99+" : count}</span>}</Link>;
}
