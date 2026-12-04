"use client";

import { useEffect, useRef, useState } from "react";
import { voteSharedPoll, useLocalData, type LocalPost } from "../../data/local-store";
import { WaitingForServer } from "../ui/WaitingForServer";

export function PostPoll({ postId, poll }: { postId: number; poll: NonNullable<LocalPost["poll"]> }) {
  const [pollSelection, setPollSelection] = useState<number[]>([]);
  const [pollExpired, setPollExpired] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const [voteError, setVoteError] = useState(false);
  const { error } = useLocalData();
  const pollClosesAt = poll.closesAt;
  useEffect(() => {
    const update = () => { const time = Date.now(); setNow(time); setPollExpired(pollClosesAt <= time); };
    const initial = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 60_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [pollClosesAt]);

  const total = poll.voters ?? 0;
  const voted = poll.voted.length > 0;
  const showResults = voted || pollExpired;
  const remaining = now === null ? null : Math.max(0, poll.closesAt - now);
  const timeLabel = remaining === null ? "" : remaining >= 86_400_000 ? `Осталось ${Math.ceil(remaining / 86_400_000)} дн.` : remaining >= 3_600_000 ? `Осталось ${Math.ceil(remaining / 3_600_000)} ч.` : `Осталось ${Math.max(1, Math.ceil(remaining / 60_000))} мин.`;
  async function submit(choices: number[]) {
    if (sendingRef.current || choices.length === 0) return;
    sendingRef.current = true;
    setSending(true); setVoteError(false);
    try { if (await voteSharedPoll(postId, choices)) setPollSelection([]); else setVoteError(true); }
    finally { sendingRef.current = false; setSending(false); }
  }
  return (
    <div className="mt-4 grid gap-2 rounded-xl border border-line bg-surface p-4" onClick={(event) => event.stopPropagation()}>
        <strong>{poll.question}</strong>
        {poll.options.map((option, index) => {
          const percent = total ? Math.round(poll.votes[index] / total * 100) : 0;
          const closed = pollExpired;
          const selected = pollSelection.includes(index);
          return <button key={`${index}-${option}`} type="button" disabled={voted || closed || sending || now === null} onClick={() => poll.multiple ? setPollSelection((current) => selected ? current.filter((item) => item !== index) : [...current, index]) : void submit([index])} className={`relative overflow-hidden rounded-lg border px-3 py-2 text-left ${selected || poll.voted.includes(index) ? "border-coral" : "border-line"} ${voted || closed ? "cursor-default" : "cursor-pointer hover:border-coral"}`}>
            {showResults && <span className="absolute inset-y-0 left-0 bg-peach" style={{ width: `${percent}%` }} />}
            <span className="relative flex justify-between gap-2"><span>{selected || poll.voted.includes(index) ? "✓ " : ""}{option}</span>{showResults && <span>{percent}% · {poll.votes[index]}</span>}</span>
          </button>;
        })}
        {poll.multiple && !voted && !pollExpired && <><span className="text-xs text-muted">Можно выбрать несколько вариантов</span><button type="button" disabled={!pollSelection.length || sending || now === null} onClick={() => void submit(pollSelection)} className="rounded-full border-0 bg-coral px-4 py-2 font-bold text-on-coral disabled:opacity-50">{sending ? "Сохраняем…" : "Проголосовать"}</button></>}
        {sending && <WaitingForServer label="Голос отправляется…" />}
        <span className="text-xs text-muted">Участников: {total} · {pollExpired ? "Опрос завершён" : timeLabel}{voted ? " · ваш голос учтён" : !pollExpired ? " · результаты после голосования или окончания" : ""}</span>
        {voteError && <p role="alert" className="m-0 text-xs text-coral-deep">{error || "Не удалось сохранить голос. Попробуйте ещё раз."}</p>}
    </div>
  );
}
