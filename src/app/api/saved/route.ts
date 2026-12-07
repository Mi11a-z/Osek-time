import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const rows = await getPrisma().savedPost.findMany({ where: { userId: user.id }, select: { postId: true } });
    return apiJson(request, { ids: rows.map((row) => Number(row.postId)) });
  } catch (error) { return apiError(request, error, "Не удалось загрузить сохранённые публикации."); }
}

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const user = await requireUser(request);
    const body = await readJson(request, 2_048);
    if (!isRecord(body) || !Number.isSafeInteger(body.postId) || Number(body.postId) <= 0 || typeof body.saved !== "boolean") throw new ApiError(400, "Проверьте публикацию.");
    const prisma = getPrisma();
    const postId = BigInt(Number(body.postId));
    if (body.saved) {
      if (!(await prisma.post.findUnique({ where: { id: postId }, select: { id: true } }))) throw new ApiError(404, "Публикация не найдена.");
      await prisma.savedPost.upsert({ where: { userId_postId: { userId: user.id, postId } }, create: { userId: user.id, postId }, update: {} });
    } else await prisma.savedPost.deleteMany({ where: { userId: user.id, postId } });
    return apiJson(request, { ok: true });
  } catch (error) { return apiError(request, error, "Не удалось изменить сохранённые публикации."); }
}

export function OPTIONS(request: Request) { return apiOptions(request); }
