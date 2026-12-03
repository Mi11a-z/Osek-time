"use client";

import { useEffect, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { sharedApiRequest } from "@/src/lib/shared-api";

type DailyStats = { date: string; users: number; posts: number; reports: number; hashtags: number };
type StatsResponse = { daily: DailyStats[]; users: { total: number; today: number; week: number; month: number } };

export function AdminChart() {
  const [data, setData] = useState<DailyStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    sharedApiRequest<StatsResponse>("/api/admin/stats")
      .then((result) => { if (!cancelled) { setData(result.daily); window.dispatchEvent(new CustomEvent("admin-stats-loaded", { detail: result })); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);


  return (
    <div className="bg-surface p-6 rounded-2xl shadow-sm border border-line mb-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-ink">Статистика по дням</h3>
        <span className="text-xs text-muted bg-peach px-2.5 py-1 rounded-full">
          {loading ? "Загрузка…" : failed ? "Не удалось загрузить" : "Данные из MySQL"}
        </span>
      </div>
      {failed ? <p className="py-16 text-center text-muted">Не удалось загрузить статистику. Обнови страницу.</p> : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--colors-line)" />
              <XAxis dataKey="date" stroke="var(--colors-muted)" fontSize={12} tickLine={false} />
              <YAxis stroke="var(--colors-muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: "var(--colors-surface)", color: "var(--colors-ink)", borderRadius: "12px", border: "1px solid var(--colors-line)", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }} />
              <Area type="monotone" dataKey="users" stroke="#f97316" fill="#f97316" fillOpacity={0.12} strokeWidth={2} name="Новые пользователи" />
              <Area type="monotone" dataKey="posts" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.12} strokeWidth={2} name="Посты" />
              <Area type="monotone" dataKey="hashtags" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.12} strokeWidth={2} name="Хэштеги" />
              <Area type="monotone" dataKey="reports" stroke="#ef4444" fill="#ef4444" fillOpacity={0.12} strokeWidth={2} name="Жалобы" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
