import { apiJson, apiOptions, isRecord } from "@/src/lib/api-response";
import { getOrCreateApiUser } from "@/src/lib/api-user";
import { getPrisma } from "@/src/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER)) return apiJson(request, { error: "Некорректный номер поста." }, 400);

    const prisma = getPrisma();
    const post = await prisma.post.findFirst({
      where: { id: postId, isHidden: false },
      select: { comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { username: true } } } } },
    });
    if (!post) return apiJson(request, { error: "Публикация не найдена." }, 404);

    return apiJson(request, post.comments.map((comment) => ({
      id: comment.id,
      text: comment.content,
      username: comment.isAnonymous ? "Аноним" : comment.author.username,
      isAnonymous: comment.isAnonymous,
      createdAt: comment.createdAt.getTime(),
    })));
  } catch (error) {
    console.error("GET /api/posts/:id/comments failed", error);
    return apiJson(request, { error: "Не удалось загрузить комментарии." }, 503);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await request.json();
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.text !== "string" || !body.text.trim() || body.text.trim().length > 2000) {
      return apiJson(request, { error: "Введите комментарий длиной до 2000 символов." }, 400);
    }
    if (body.isAnonymous !== undefined && typeof body.isAnonymous !== "boolean") {
      return apiJson(request, { error: "Проверьте режим комментария." }, 400);
    }

    const user = await getOrCreateApiUser({ username: body.username, displayName: body.displayName, city: body.city });
    if (!user) return apiJson(request, { error: "Укажите корректный ник аккаунта." }, 400);

    const prisma = getPrisma();
    const post = await prisma.post.findFirst({ where: { id: postId, isHidden: false }, select: { id: true } });
    if (!post) return apiJson(request, { error: "Публикация не найдена." }, 404);

    const comment = await prisma.comment.create({
      data: { postId, authorId: user.id, content: body.text.trim(), isAnonymous: body.isAnonymous === true },
      include: { author: { select: { username: true } } },
    });
    return apiJson(request, {
      id: comment.id,
      text: comment.content,
      username: comment.isAnonymous ? "Аноним" : comment.author.username,
      isAnonymous: comment.isAnonymous,
      createdAt: comment.createdAt.getTime(),
    }, 201);
  } catch (error) {
    console.error("POST /api/posts/:id/comments failed", error);
    return apiJson(request, { error: "Не удалось сохранить комментарий." }, 500);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await request.json();
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.commentId !== "string") {
      return apiJson(request, { error: "Некорректный запрос удаления комментария." }, 400);
    }
    const user = await getOrCreateApiUser({ username: body.username, displayName: body.displayName, city: body.city });
    if (!user) return apiJson(request, { error: "Укажите корректный ник аккаунта." }, 400);

    const prisma = getPrisma();
    const comment = await prisma.comment.findUnique({ where: { id: body.commentId } });
    if (!comment || comment.postId !== postId) return apiJson(request, { error: "Комментарий не найден." }, 404);
    if (comment.authorId !== user.id) return apiJson(request, { error: "Удалить можно только свой комментарий." }, 403);
    await prisma.comment.delete({ where: { id: comment.id } });
    return apiJson(request, { deleted: true });
  } catch (error) {
    console.error("DELETE /api/posts/:id/comments failed", error);
    return apiJson(request, { error: "Не удалось удалить комментарий." }, 500);
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}
