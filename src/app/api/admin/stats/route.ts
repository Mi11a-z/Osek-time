import { apiError, apiJson, apiOptions, ApiError } from "@/src/lib/api-response";
import { currentUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    const user = await currentUser(request);
    if (!user || user.role !== "ADMIN") throw new ApiError(403, "Доступ только для администратора.");

    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const week = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const month = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const prisma = getPrisma();
    const [total, todayCount, weekCount, monthCount] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: today } } }),
      prisma.user.count({ where: { createdAt: { gte: week } } }),
      prisma.user.count({ where: { createdAt: { gte: month } } }),
    ]);

    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    const days = Array.from({ length: 7 }, (_, index) => {
      const from = new Date(start);
      from.setDate(start.getDate() + index);
      const to = new Date(from);
      to.setDate(to.getDate() + 1);
      return { from, to, date: from.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "") };
    });
    const daily = await Promise.all(days.map(async ({ from, to, date }) => {
      const [users, posts] = await Promise.all([
        prisma.user.count({ where: { createdAt: { gte: from, lt: to } } }),
        prisma.post.count({ where: { createdAt: { gte: from, lt: to } } }),
      ]);
      return { date, users, posts };
    }));

    return apiJson(request, { total, today: todayCount, week: weekCount, month: monthCount, daily });
  } catch (error) {
    return apiError(request, error, "Не удалось загрузить статистику пользователей.");
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}