import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

const reasons = new Set(["spam", "abuse", "hate", "violence", "illegal", "personal", "other"]);

export async function POST(request: Request) {
  try {
    const reporter = await requireUser(request);
    const input = await readJson(request);
    if (!isRecord(input) || !Number.isSafeInteger(input.postId) || Number(input.postId) <= 0 || typeof input.reason !== "string" || !reasons.has(input.reason)) {
      throw new ApiError(400, "Проверьте данные жалобы.");
    }
    const prisma = getPrisma();
    const post = await prisma.post.findUnique({ where: { id: BigInt(Number(input.postId)) }, select: { id: true } });
    if (!post) throw new ApiError(404, "Публикация не найдена.");
    const existing = await prisma.report.findUnique({ where: { postId_reporterId: { postId: post.id, reporterId: reporter.id } } });
    if (existing) throw new ApiError(409, "Вы уже отправляли жалобу на эту публикацию.");
    const report = await prisma.report.create({ data: { postId: post.id, reporterId: reporter.id, reason: input.reason } });
    return apiJson(request, { id: report.id, createdAt: report.createdAt.getTime() }, 201);
  } catch (error) {
    return apiError(request, error, "Не удалось отправить жалобу.");
  }
}

export function OPTIONS(request: Request) { return apiOptions(request); }