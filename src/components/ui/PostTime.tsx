import { formatTime } from "../../data/format-time";

export function PostTime({ minutes, createdAt }: { minutes: number; createdAt?: number }) {
  const timestamp = createdAt ?? Date.now() - Math.max(0, minutes) * 60_000;
  const date = new Date(timestamp);
  const exactDate = Number.isFinite(date.getTime())
    ? date.toLocaleString("ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Almaty" })
    : "";

  return (
    <span className="group/post-time relative inline-flex cursor-help">
      <time
        dateTime={Number.isFinite(date.getTime()) ? date.toISOString() : undefined}
        aria-label={exactDate ? `Опубликовано ${exactDate}` : undefined}
        tabIndex={0}
      >
        {formatTime(minutes)}
      </time>
      {exactDate && <span role="tooltip" className="pointer-events-none absolute left-0 top-full z-30 mt-2 w-max max-w-[min(80vw,20rem)] rounded-lg bg-ink px-3 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/post-time:opacity-100 group-focus-within/post-time:opacity-100">
        {exactDate}
      </span>}
    </span>
  );
}