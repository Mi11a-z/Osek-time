import { NextResponse } from 'next/server';
import { getPrisma } from '@/src/lib/prisma';
import { currentUser } from '@/src/lib/auth';

export async function GET(request: Request) {
  try {
    const actor = await currentUser(request);
    if (!actor || actor.role !== 'ADMIN') return NextResponse.json({ error: 'Доступ запрещён.' }, { status: 403 });    const prisma = getPrisma();
    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - 364);
    startDate.setHours(0, 0, 0, 0);
    const dates: { date: string; start: Date; end: Date }[] = [];

    for (let offset = 0; offset < 365; offset += 1) {
      const start = new Date(startDate);
      start.setDate(startDate.getDate() + offset);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      dates.push({ date: start.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', ''), start, end });
    }

    const [users, posts, reports, totalUsers, totalPosts, totalReports, hiddenPosts, blockedUsers] = await Promise.all([
      prisma.user.findMany({ where: { createdAt: { gte: startDate } }, select: { createdAt: true } }),
      prisma.post.findMany({ where: { createdAt: { gte: startDate } }, select: { createdAt: true, content: true, question: true } }),
      prisma.report.findMany({ where: { createdAt: { gte: startDate } }, select: { createdAt: true, status: true } }),
      prisma.user.count(),
      prisma.post.count({ where: { isHidden: false } }),
      prisma.report.count(),
      prisma.post.count({ where: { isHidden: true } }),
      prisma.user.count({ where: { status: 'BANNED' } }),
    ]);
    const daily = dates.map(({ date, start, end }) => ({
      date,
      users: users.filter((item) => item.createdAt >= start && item.createdAt < end).length,
      posts: posts.filter((item) => item.createdAt >= start && item.createdAt < end).length,
      reports: reports.filter((item) => item.createdAt >= start && item.createdAt < end).length,
      hashtags: posts.filter((item) => item.createdAt >= start && item.createdAt < end)
        .reduce((sum, item) => sum + Array.from(`${item.question ?? ''} ${item.content}`.matchAll(/#[\p{L}\p{N}_]+/gu)).length, 0),
    }));

    const hourStarts = Array.from({ length: 24 }, (_, hour) => {
      const start = new Date(now);
      start.setHours(hour, 0, 0, 0);
      const end = new Date(start);
      end.setHours(end.getHours() + 1);
      return { date: `${String(hour).padStart(2, '0')}:00`, start, end };
    });
    const hourly = hourStarts.map(({ date, start, end }) => ({
      date,
      users: users.filter((item) => item.createdAt >= start && item.createdAt < end).length,
      posts: posts.filter((item) => item.createdAt >= start && item.createdAt < end).length,
      reports: reports.filter((item) => item.createdAt >= start && item.createdAt < end).length,
      hashtags: posts.filter((item) => item.createdAt >= start && item.createdAt < end)
        .reduce((sum, item) => sum + Array.from(`${item.question ?? ''} ${item.content}`.matchAll(/#[\p{L}\p{N}_]+/gu)).length, 0),
    }));

    const periodStart = (days: number) => {
      const date = new Date(now);
      date.setDate(date.getDate() - days + 1);
      date.setHours(0, 0, 0, 0);
      return date;
    };
    const countSince = (items: { createdAt: Date }[], days: number) => items.filter((item) => item.createdAt >= periodStart(days)).length;

    return NextResponse.json({
      daily,
      hourly,
      users: { total: totalUsers, today: countSince(users, 1), week: countSince(users, 7), month: await prisma.user.count({ where: { createdAt: { gte: periodStart(30) } } }) },
      posts: { total: totalPosts, today: countSince(posts, 1), week: countSince(posts, 7), month: await prisma.post.count({ where: { createdAt: { gte: periodStart(30) }, isHidden: false } }) },
      reports: { total: totalReports, today: countSince(reports, 1), week: countSince(reports, 7), month: await prisma.report.count({ where: { createdAt: { gte: periodStart(30) } } }) },
      moderation: { hiddenPosts, blockedUsers, newReports: await prisma.report.count({ where: { status: 'NEW' } }) },
      popularHashtags: Array.from(posts.reduce<Map<string, number>>((counts, item) => {
        for (const match of `${item.question ?? ''} ${item.content}`.matchAll(/#[\p{L}\p{N}_]+/gu)) {
          const tag = match[0].toLocaleLowerCase('ru-RU');
          counts.set(tag, (counts.get(tag) ?? 0) + 1);
        }
        return counts;
      }, new Map<string, number>()).entries()).sort((a, b) => b[1] - a[1]),
    });
  } catch (error) {
    console.error('Database Error:', error);
    return NextResponse.json({ error: 'Ошибка получения статистики из базы данных' }, { status: 500 });
  }
}
