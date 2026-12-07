import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    requireMutation(request);
    const user = await requireUser(request);
    const { id: rawId } = await context.params;
    if (!/^\d{1,15}$/.test(rawId) || BigInt(rawId) <= 0) throw new ApiError(400, "Некорректный номер публикации.");
    const body = await readJson(request, 2_048);
    if (!isRecord(body) || typeof body.pinned !== "boolean") throw new ApiError(400, "Некорректное действие.");
    const prisma = getPrisma();
    const id = BigInt(rawId);
    const post = await prisma.post.findFirst({ where: { id, authorId: user.id, isAnonymous: false }, select: { id: true } });
    if (!post) throw new ApiError(404, "Открытая публикация не найдена.");
    await prisma.$transaction(async (tx) => {
      if (body.pinned) await tx.post.updateMany({ where: { authorId: user.id, isPinned: true }, data: { isPinned: false } });
      await tx.post.update({ where: { id }, data: { isPinned: body.pinned as boolean } });
    });
    return apiJson(request, { ok: true });
  } catch (error) { return apiError(request, error, "Не удалось закрепить публикацию."); }
}

export function OPTIONS(request: Request) { return apiOptions(request); }
