"use client";

import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Brush } from "recharts";
import { sharedApiRequest } from "@/src/lib/shared-api";

type DailyStats = { date: string; users: number; posts: number; reports: number; hashtags: number };
type StatsResponse = { daily: DailyStats[]; hourly: DailyStats[]; users: { total: number; today: number; week: number; month: number } };
type Period = "day" | "week" | "month" | "custom";

export function AdminChart() {
  const [data, setData] = useState<DailyStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hourly, setHourly] = useState<DailyStats[]>([]);
  const [period, setPeriod] = useState<Period>("week");
  const [range, setRange] = useState({ startIndex: 0, endIndex: 364 });

  useEffect(() => {
    let cancelled = false;
    sharedApiRequest<StatsResponse>("/api/admin/stats")
      .then((result) => { if (!cancelled) { setData(result.daily); setHourly(result.hourly ?? []); setRange({ startIndex: Math.max(0, result.daily.length - 30), endIndex: Math.max(0, result.daily.length - 1) }); window.dispatchEvent(new CustomEvent("admin-stats-loaded", { detail: result })); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const chartData = useMemo(() => {
    if (period === "day") return hourly;
    if (period === "week") return data.slice(-7);
    if (period === "month") return data.slice(-30);
    return data;
  }, [data, hourly, period]);


  return (
    <div className="bg-surface p-6 rounded-2xl shadow-sm border border-line mb-6">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h3 className="text-lg font-semibold text-ink">Статистика</h3>
        <span className="text-xs text-muted bg-peach px-2.5 py-1 rounded-full">
          {loading ? "Загрузка…" : failed ? "Не удалось загрузить" : "Данные из MySQL"}
        </span>
      </div>
      <div className="flex w-full flex-nowrap items-center gap-2 overflow-x-auto pb-1 mb-4" role="group" aria-label="Период статистики">
        {([ ["day", "День"], ["week", "Неделя"], ["month", "Месяц"], ["custom", "Выбрать на графике"] ] as const).map(([value, label]) => (
          <button key={value} type="button" onClick={() => setPeriod(value)} aria-pressed={period === value}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${period === value ? "border-[#f97316] bg-[#f97316] text-white" : "border-line bg-surface text-muted hover:border-[#f97316] hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      {failed ? <p className="py-16 text-center text-muted">Не удалось загрузить статистику. Обнови страницу.</p> : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--colors-line)" />
              <XAxis dataKey="date" stroke="var(--colors-muted)" fontSize={12} tickLine={false} minTickGap={24} />
              <YAxis stroke="var(--colors-muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: "var(--colors-surface)", color: "var(--colors-ink)", borderRadius: "12px", border: "1px solid var(--colors-line)", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }} />
              <Area type="monotone" dataKey="users" stroke="#f97316" fill="#f97316" fillOpacity={0.12} strokeWidth={2} name="Новые пользователи" />
              <Area type="monotone" dataKey="posts" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.12} strokeWidth={2} name="Посты" />
              <Area type="monotone" dataKey="hashtags" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.12} strokeWidth={2} name="Хэштеги" />
              <Area type="monotone" dataKey="reports" stroke="#ef4444" fill="#ef4444" fillOpacity={0.12} strokeWidth={2} name="Жалобы" />
              {period === "custom" && <Brush dataKey="date" height={24} travellerWidth={10} startIndex={range.startIndex} endIndex={range.endIndex} onChange={(next) => {
                if (typeof next.startIndex === "number" && typeof next.endIndex === "number") setRange({ startIndex: next.startIndex, endIndex: next.endIndex });
              }} stroke="var(--colors-muted)" fill="var(--colors-surface)" />}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
