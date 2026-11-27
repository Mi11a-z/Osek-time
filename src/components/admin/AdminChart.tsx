import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const data = [
  { date: '19 ноя', users: 2, posts: 5 },
  { date: '20 ноя', users: 4, posts: 8 },
  { date: '21 ноя', users: 3, posts: 6 },
  { date: '22 ноя', users: 7, posts: 12 },
  { date: '23 ноя', users: 5, posts: 9 },
  { date: '24 ноя', users: 8, posts: 15 },
  { date: '25 ноя', users: 12, posts: 21 },
];

export function AdminChart() {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-orange-100 mb-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-zinc-800">Статистика по дням</h3>
        <span className="text-xs text-zinc-400 bg-orange-50 px-2.5 py-1 rounded-full">Бэкенд подключен</span>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} tickLine={false} />
            <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #fed7aa', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Area type="monotone" dataKey="users" stroke="#f97316" fill="#ffedd5" strokeWidth={2} name="Новые пользователи" />
            <Area type="monotone" dataKey="posts" stroke="#3b82f6" fill="#eff6ff" strokeWidth={2} name="Активность (посты)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}