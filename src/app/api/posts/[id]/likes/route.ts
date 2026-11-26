import { apiJson, apiOptions, isRecord } from "@/src/lib/api-response";
import { getOrCreateApiUser } from "@/src/lib/api-user";
import { getPrisma } from "@/src/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await request.json();
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.liked !== "boolean") {
      return apiJson(request, { error: "Некорректный запрос лайка." }, 400);
    }

    const user = await getOrCreateApiUser({ username: body.username, displayName: body.displayName, city: body.city });
    if (!user) return apiJson(request, { error: "Укажите корректный ник аккаунта." }, 400);

    const prisma = getPrisma();
    const result = await prisma.$transaction(async (transaction) => {
      const post = await transaction.post.findUnique({ where: { id: postId }, select: { id: true, isHidden: true } });
      if (!post || post.isHidden) return null;

      const key = { userId_postId: { userId: user.id, postId } };
      const existing = await transaction.like.findUnique({ where: key });
      if (body.liked && !existing) {
        await transaction.like.create({ data: { userId: user.id, postId } });
        return transaction.post.update({ where: { id: postId }, data: { likesCount: { increment: 1 } }, select: { likesCount: true } });
      }
      if (!body.liked && existing) {
        await transaction.like.delete({ where: key });
        return transaction.post.update({ where: { id: postId }, data: { likesCount: { decrement: 1 } }, select: { likesCount: true } });
      }
      return transaction.post.findUnique({ where: { id: postId }, select: { likesCount: true } });
    });

    if (!result) return apiJson(request, { error: "Публикация не найдена." }, 404);
    return apiJson(request, { liked: body.liked, likes: result.likesCount });
  } catch (error) {
    console.error("POST /api/posts/:id/likes failed", error);
    return apiJson(request, { error: "Не удалось обновить лайк." }, 500);
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}
