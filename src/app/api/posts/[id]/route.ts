import { apiJson, apiOptions, isRecord } from "@/src/lib/api-response";
import { getOrCreateApiUser } from "@/src/lib/api-user";
import { getPrisma } from "@/src/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await request.json();
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body) || typeof body.text !== "string" || body.text.trim().length > 5000) {
      return apiJson(request, { error: "Введите текст длиной до 5000 символов." }, 400);
    }

    const user = await getOrCreateApiUser({ username: body.username, displayName: body.displayName, city: body.city });
    if (!user) return apiJson(request, { error: "Укажите корректный ник аккаунта." }, 400);

    const prisma = getPrisma();
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, image: true, poll: true } });
    if (!post) return apiJson(request, { error: "Публикация не найдена." }, 404);
    if (post.authorId !== user.id) return apiJson(request, { error: "Изменять можно только свою публикацию." }, 403);
    if (!body.text.trim() && !post.image && !post.poll) return apiJson(request, { error: "В публикации должен остаться текст, фото или опрос." }, 400);

    await prisma.post.update({ where: { id: postId }, data: { content: body.text.trim() } });
    return apiJson(request, { updated: true });
  } catch (error) {
    console.error("PATCH /api/posts/:id failed", error);
    return apiJson(request, { error: "Не удалось сохранить изменения публикации." }, 500);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const postId = /^\d+$/.test(id) ? BigInt(id) : BigInt(0);
    const body: unknown = await request.json();
    if (postId <= BigInt(0) || postId > BigInt(Number.MAX_SAFE_INTEGER) || !isRecord(body)) {
      return apiJson(request, { error: "Некорректный запрос удаления публикации." }, 400);
    }

    const user = await getOrCreateApiUser({ username: body.username, displayName: body.displayName, city: body.city });
    if (!user) return apiJson(request, { error: "Укажите корректный ник аккаунта." }, 400);

    const prisma = getPrisma();
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true } });
    if (!post) return apiJson(request, { error: "Публикация не найдена." }, 404);
    if (post.authorId !== user.id) return apiJson(request, { error: "Удалить можно только свою публикацию." }, 403);

    await prisma.post.delete({ where: { id: postId } });
    return apiJson(request, { deleted: true });
  } catch (error) {
    console.error("DELETE /api/posts/:id failed", error);
    return apiJson(request, { error: "Не удалось удалить публикацию." }, 500);
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}
