import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation } from "@/src/lib/api-response";
import { currentUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const actor = await currentUser(request);
    if (!actor || actor.role !== "ADMIN") throw new ApiError(403, "Доступ только для администратора.");
    const data = await readJson(request);
    if (!isRecord(data) || typeof data.action !== "string") throw new ApiError(400, "Некорректное действие.");
    const prisma = getPrisma();

    if (data.action === "dismiss-report") {
      if (typeof data.reportId !== "string") throw new ApiError(400, "Не указана жалоба.");
      const result = await prisma.report.updateMany({ where: { id: data.reportId, status: "NEW" }, data: { status: "RESOLVED" } });
      if (!result.count) throw new ApiError(404, "Новая жалоба не найдена.");
    } else if (data.action === "hide-post" || data.action === "restore-post") {
      if (!Number.isSafeInteger(data.postId) || Number(data.postId) <= 0) throw new ApiError(400, "Не указана публикация.");
      const id = BigInt(Number(data.postId));
      const hidden = data.action === "hide-post";
      await prisma.$transaction(async (tx) => {
        const post = await tx.post.findUnique({ where: { id }, select: { id: true } });
        if (!post) throw new ApiError(404, "Публикация не найдена в общей базе.");
        await tx.post.update({ where: { id }, data: { isHidden: hidden, hiddenById: hidden ? actor.id : null } });
        if (hidden) await tx.report.updateMany({ where: { postId: id, status: "NEW" }, data: { status: "RESOLVED" } });
      });
    } else if (data.action === "block-user" || data.action === "unblock-user") {
      if (typeof data.username !== "string" || !/^[a-z0-9_.]{3,32}$/i.test(data.username)) throw new ApiError(400, "Не указан ник пользователя.");
      const target = await prisma.user.findUnique({ where: { username: data.username.toLowerCase() } });
      if (!target) throw new ApiError(404, "Пользователь не найден в общей базе.");
      if (target.id === actor.id || target.role !== "USER") throw new ApiError(403, "Нельзя блокировать этот аккаунт.");
      const banned = data.action === "block-user";
      await prisma.user.update({ where: { id: target.id }, data: { status: banned ? "BANNED" : "ACTIVE" } });
      if (banned) await prisma.report.updateMany({ where: { post: { authorId: target.id }, status: "NEW" }, data: { status: "RESOLVED" } });
    } else {
      throw new ApiError(400, "Неизвестное действие.");
    }
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error, "Не удалось выполнить действие модерации.");
  }
}

export function OPTIONS(request: Request) { return apiOptions(request); }