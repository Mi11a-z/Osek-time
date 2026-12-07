import { Prisma } from "@prisma/client";
import { apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { messageError, findRecipient } from "@/src/lib/direct-messages";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ username: string }> }) {
  try {
    const user = await requireUser(request);
    const recipient = await findRecipient((await params).username, user.id);
    const body = await readJson(request);
    if (!isRecord(body) || typeof body.blocked !== "boolean") throw new ApiError(400, "Некорректный запрос.");
    const key = { blockerId: user.id, blockedId: recipient.id };
    await getPrisma().$transaction(async (tx) => {
      if (body.blocked) await tx.directBlock.upsert({ where: { blockerId_blockedId: key }, create: key, update: {} });
      else await tx.directBlock.deleteMany({ where: key });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return apiJson(request, { blocked: body.blocked });
  } catch (error) { return messageError(request, error, "Не удалось изменить блокировку."); }
}
export const OPTIONS = apiOptions;
