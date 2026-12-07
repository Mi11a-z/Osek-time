import { apiError, apiJson, apiOptions, ApiError, requireMutation } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    requireMutation(request);
    const user = await requireUser(request);
    const { id: rawId } = await context.params;
    if (!/^\d{1,15}$/.test(rawId) || BigInt(rawId) <= 0) throw new ApiError(400, "Некорректный номер публикации.");
    const prisma = getPrisma();
    const postId = BigInt(rawId);
    if (!(await prisma.post.findFirst({ where: { id: postId, isHidden: false }, select: { id: true } }))) throw new ApiError(404, "Публикация не найдена.");
    await prisma.postView.upsert({ where: { userId_postId: { userId: user.id, postId } }, create: { userId: user.id, postId }, update: {} });
    return apiJson(request, { ok: true });
  } catch (error) { return apiError(request, error, "Не удалось сохранить просмотр."); }
}

export function OPTIONS(request: Request) { return apiOptions(request); }
