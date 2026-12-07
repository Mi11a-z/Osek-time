import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation, validUsername } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    const rows = await getPrisma().follow.findMany({ select: { follower: { select: { username: true } }, followed: { select: { username: true } } } });
    const graph: Record<string, string[]> = {};
    for (const row of rows) {
      const follower = row.follower.username.toLowerCase();
      const followed = row.followed.username.toLowerCase();
      (graph[follower] ??= []).push(followed);
    }
    return apiJson(request, { graph });
  } catch (error) {
    return apiError(request, error, "Не удалось загрузить подписки.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request);
    const body = await readJson(request, 2_048);
    if (!isRecord(body) || !validUsername(body.username) || typeof body.follow !== "boolean") throw new ApiError(400, "Укажите аккаунт для подписки.");
    const username = body.username.toLowerCase();
    if (username === actor.username.toLowerCase()) throw new ApiError(400, "Нельзя подписаться на себя.");
    const prisma = getPrisma();
    const target = await prisma.user.findUnique({ where: { username }, select: { id: true, status: true } });
    if (!target || target.status !== "ACTIVE") throw new ApiError(404, "Аккаунт не найден.");
    const where = { followerId_followedId: { followerId: actor.id, followedId: target.id } };
    if (body.follow) await prisma.follow.upsert({ where, create: { followerId: actor.id, followedId: target.id }, update: {} });
    else await prisma.follow.deleteMany({ where: { followerId: actor.id, followedId: target.id } });
    return apiJson(request, { ok: true });
  } catch (error) {
    return apiError(request, error, "Не удалось обновить подписку.");
  }
}

export function OPTIONS(request: Request) { return apiOptions(request); }