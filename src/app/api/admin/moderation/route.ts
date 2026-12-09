import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation } from "@/src/lib/api-response";
import { currentUser, isBanned } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    requireMutationSafeOrigin(request);
    const actor = await currentUser(request);
    if (!actor || actor.role !== "ADMIN") throw new ApiError(403, "Доступ только для администратора.");
    const prisma = getPrisma();
    const [reports, hiddenPosts, bannedUsers, history] = await Promise.all([
      prisma.report.findMany({ include: { reporter: { select: { username: true } }, post: { include: { author: { select: { username: true, displayName: true } } } } }, orderBy: { createdAt: "desc" }, take: 500 }),
      prisma.post.findMany({ where: { isHidden: true }, select: { id: true } }),
      prisma.user.findMany({ where: { status: "BANNED" }, select: { id: true, username: true, displayName: true, bannedUntil: true, status: true } }),
      prisma.moderationEvent.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    ]);
    return apiJson(request, {
      reports: reports.map((report) => ({
        id: report.id, postId: Number(report.postId), postText: report.post.content,
        postAuthor: report.post.isAnonymous ? "Аноним" : report.post.author.displayName || report.post.author.username,
        authorId: report.post.author.username,
        accountUsername: report.post.author.username,
        reason: report.reason, details: report.details, reporter: report.reporter.username,
        createdAt: report.createdAt.getTime(), status: report.status === "NEW" ? "new" : "resolved",
        resolution: report.status === "NEW" ? undefined : "Рассмотрено администрацией",
      })),
      removed: hiddenPosts.map((post) => Number(post.id)),
      blocked: bannedUsers.filter(isBanned).map((user) => user.username),
      bannedUsers: bannedUsers.filter(isBanned).map((user) => {
        const event = history.find((item) => item.action === "user_blocked" && item.targetId === user.username);
        return { username: user.username, displayName: user.displayName, bannedUntil: user.bannedUntil?.getTime() ?? null, reason: event?.reason ?? "Причина не указана" };
      }),
      history: history.map((event) => ({
        id: event.id, createdAt: event.createdAt.getTime(), action: event.action,
        targetId: event.targetId, targetLabel: event.targetLabel,
        postId: event.postId ? Number(event.postId) : undefined,
        reportId: event.reportId ?? undefined, reason: event.reason ?? undefined,
        postText: event.postText ?? undefined, description: event.description,
      })),
    });
  } catch (error) { return apiError(request, error, "Не удалось загрузить модерацию из базы данных."); }
}

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const actor = await currentUser(request);
    if (!actor || actor.role !== "ADMIN") throw new ApiError(403, "Доступ только для администратора.");
    const data = await readJson(request);
    if (!isRecord(data) || typeof data.action !== "string") throw new ApiError(400, "Некорректное действие.");
    const prisma = getPrisma();

    let event: { action: string; targetId?: string; targetLabel?: string; postId?: bigint; reportId?: string; reason?: string; postText?: string; description: string } | null = null;
    if (data.action === "dismiss-report") {
      if (typeof data.reportId !== "string") throw new ApiError(400, "Не указана жалоба.");
      const report = await prisma.report.findFirst({ where: { id: data.reportId, status: "NEW" }, include: { post: { include: { author: { select: { username: true, displayName: true } } } } } });
      if (!report) throw new ApiError(404, "Новая жалоба не найдена.");
      await prisma.report.update({ where: { id: report.id }, data: { status: "RESOLVED" } });
      event = { action: "report_dismissed", targetId: report.post.isAnonymous ? undefined : report.post.author.username, targetLabel: report.post.isAnonymous ? "Аноним" : report.post.author.displayName || report.post.author.username, postId: report.postId, reportId: report.id, reason: report.reason, postText: report.post.content, description: "Жалоба отклонена администратором" };
    } else if (data.action === "hide-post" || data.action === "restore-post") {
      if (!Number.isSafeInteger(data.postId) || Number(data.postId) <= 0) throw new ApiError(400, "Не указана публикация.");
      const id = BigInt(Number(data.postId));
      const hidden = data.action === "hide-post";
      await prisma.$transaction(async (tx) => {
        const post = await tx.post.findUnique({ where: { id }, include: { author: { select: { username: true, displayName: true } }, reports: { orderBy: { createdAt: "desc" }, take: 1 } } });
        if (!post) throw new ApiError(404, "Публикация не найдена в общей базе.");
        await tx.post.update({ where: { id }, data: { isHidden: hidden, hiddenById: hidden ? actor.id : null } });
        if (hidden) await tx.report.updateMany({ where: { postId: id, status: "NEW" }, data: { status: "RESOLVED" } });
        event = { action: hidden ? "post_removed" : "post_restored", targetId: post.author.username, targetLabel: post.isAnonymous ? "Аноним" : post.author.displayName || post.author.username, postId: id, reason: post.reports[0]?.reason, postText: post.content, description: hidden ? "Публикация скрыта администратором" : "Публикация восстановлена администратором" };
      });
    } else if (data.action === "block-user" || data.action === "unblock-user") {
      if (typeof data.username !== "string" || !/^[a-z0-9_.]{3,32}$/i.test(data.username)) throw new ApiError(400, "Не указан ник пользователя.");
      const target = await prisma.user.findUnique({ where: { username: data.username.toLowerCase() } });
      if (!target) throw new ApiError(404, "Пользователь не найден в общей базе.");
      if (target.id === actor.id || target.role !== "USER") throw new ApiError(403, "Нельзя блокировать этот аккаунт.");
      const banned = data.action === "block-user";
      const durationMs: Record<string, number> = { "1h": 60 * 60_000, "1d": 24 * 60 * 60_000, "7d": 7 * 24 * 60 * 60_000, "30d": 30 * 24 * 60 * 60_000 };
      const duration = typeof data.duration === "string" ? data.duration : "7d";
      if (banned && ![...Object.keys(durationMs), "forever"].includes(duration)) throw new ApiError(400, "Выберите корректный срок блокировки.");
      const reason = typeof data.reason === "string" ? data.reason.trim().slice(0, 100) : "";
      if (banned && !reason) throw new ApiError(400, "Укажите причину блокировки.");
      const bannedUntil = !banned || duration === "forever" ? null : new Date(Date.now() + durationMs[duration]!);
      await prisma.user.update({ where: { id: target.id }, data: { status: banned ? "BANNED" : "ACTIVE", bannedUntil } });
      if (banned) await prisma.report.updateMany({ where: { post: { authorId: target.id }, status: "NEW" }, data: { status: "RESOLVED" } });
      event = { action: banned ? "user_blocked" : "user_unblocked", targetId: target.username, targetLabel: target.displayName || target.username, reason: banned ? reason : undefined, description: banned ? `Аккаунт заблокирован администратором (${duration === "forever" ? "бессрочно" : duration})` : "Блокировка аккаунта снята" };
    } else {
      throw new ApiError(400, "Неизвестное действие.");
    }
    if (event) await prisma.moderationEvent.create({ data: { ...event, actorId: actor.id } });
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error, "Не удалось выполнить действие модерации.");
  }
}

export function OPTIONS(request: Request) { return apiOptions(request); }

function requireMutationSafeOrigin(request: Request) {
  // The GET is read-only but still requires the same configured HTTPS origin.
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) throw new ApiError(403, "Источник запроса не разрешён.");
}
