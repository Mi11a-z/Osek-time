import { apiJson, apiOptions, apiError, readJson, isRecord } from "@/src/lib/api-response";
import { requireActiveUser, requireUser } from "@/src/lib/auth";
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
      select: { comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { username: true, avatar: true } } } } },
    });
    if (!post) return apiJson(request, { error: "Публикация не найдена." }, 404);

    return apiJson(request, post.comments.map((comment) => ({
      id: comment.id,
      parentId: comment.parentId ?? undefined,
      text: comment.content,
      username: comment.author.username,
      isAnonymous: comment.isAnonymous,
      avatar: comment.isAnonymous ? undefined : comment.author.avatar ?? undefined,
      createdAt: comment.createdAt.getTime(),
    })));
  } catch (error) {
    return apiError(request, error, "Не удалось загрузить комментарии.");
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await readJson(request, 12_100_000);
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.text !== "string" || !body.text.trim() || body.text.trim().length > 2000) {
      return apiJson(request, { error: "Введите комментарий длиной до 2000 символов." }, 400);
    }
    if (body.isAnonymous !== undefined && typeof body.isAnonymous !== "boolean") {
      return apiJson(request, { error: "Проверьте режим комментария." }, 400);
    }


    const prisma = getPrisma();
    const post = await prisma.post.findFirst({ where: { id: postId, isHidden: false }, select: { id: true } });
    if (!post) return apiJson(request, { error: "Публикация не найдена." }, 404);

    if (body.parentId !== undefined && (typeof body.parentId !== "string" || body.parentId.length > 191)) return apiJson(request, { error: "Некорректный комментарий для ответа." }, 400);
    if (typeof body.parentId === "string") {
      const parent = await prisma.comment.findFirst({ where: { id: body.parentId, postId }, select: { id: true } });
      if (!parent) return apiJson(request, { error: "Комментарий, на который вы отвечаете, уже удалён." }, 404);
    }

    const comment = await prisma.comment.create({
      data: { postId, authorId: user.id, content: body.text.trim(), isAnonymous: body.isAnonymous === true, parentId: typeof body.parentId === "string" ? body.parentId : null },
      include: { author: { select: { username: true, avatar: true } } },
    });
    return apiJson(request, {
      id: comment.id,
      parentId: comment.parentId ?? undefined,
      text: comment.content,
      username: comment.author.username,
      isAnonymous: comment.isAnonymous,
      avatar: comment.isAnonymous ? undefined : comment.author.avatar ?? undefined,
      createdAt: comment.createdAt.getTime(),
    }, 201);
  } catch (error) {
    return apiError(request, error, "Не удалось сохранить комментарий.");
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const user = await requireActiveUser(request);
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await readJson(request, 12_100_000);
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.commentId !== "string" || typeof body.text !== "string" || !body.text.trim() || body.text.trim().length > 2000) {
      return apiJson(request, { error: "Введите комментарий длиной до 2000 символов." }, 400);
    }
    const prisma = getPrisma();
    const comment = await prisma.comment.findUnique({ where: { id: body.commentId } });
    if (!comment || comment.postId !== postId) return apiJson(request, { error: "Комментарий не найден." }, 404);
    if (comment.authorId !== user.id) return apiJson(request, { error: "Изменить можно только свой комментарий." }, 403);
    const updated = await prisma.comment.update({ where: { id: comment.id }, data: { content: body.text.trim() } });
    return apiJson(request, { id: updated.id, text: updated.content, updatedAt: updated.createdAt.getTime() });
  } catch (error) {
    return apiError(request, error, "Не удалось изменить комментарий.");
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await readJson(request, 12_100_000);
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.commentId !== "string") {
      return apiJson(request, { error: "Некорректный запрос удаления комментария." }, 400);
    }

    const prisma = getPrisma();
    const comment = await prisma.comment.findUnique({ where: { id: body.commentId } });
    if (!comment || comment.postId !== postId) return apiJson(request, { error: "Комментарий не найден." }, 404);
    if (comment.authorId !== user.id && user.role !== "ADMIN") return apiJson(request, { error: "Удалить комментарий может только его автор или администратор." }, 403);
    await prisma.comment.delete({ where: { id: comment.id } });
    return apiJson(request, { deleted: true });
  } catch (error) {
    return apiError(request, error, "Не удалось удалить комментарий.");
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}
