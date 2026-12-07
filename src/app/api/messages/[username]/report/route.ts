import { apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { messageError, findRecipient, sortedPair } from "@/src/lib/direct-messages";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ username: string }> }) {
  try {
    const user = await requireUser(request);
    const recipient = await findRecipient((await params).username, user.id);
    const body = await readJson(request);
    if (!isRecord(body) || typeof body.messageId !== "string" || !/^[a-z0-9]{1,191}$/i.test(body.messageId) || typeof body.reason !== "string" || !body.reason.trim() || body.reason.trim().length > 500) throw new ApiError(400, "Опишите причину жалобы (до 500 символов).");
    const prisma = getPrisma();
    const pair = sortedPair(user.id, recipient.id);
    const message = await prisma.directMessage.findFirst({ where: { id: body.messageId, senderId: recipient.id, conversation: pair }, select: { id: true } });
    if (!message) throw new ApiError(404, "Сообщение не найдено.");
    try { await prisma.directMessageReport.create({ data: { messageId: message.id, reporterId: user.id, reason: body.reason.trim() } }); }
    catch (error) { if (isRecord(error) && error.code === "P2002") throw new ApiError(409, "Вы уже пожаловались на это сообщение."); throw error; }
    return apiJson(request, { ok: true }, 201);
  } catch (error) { return messageError(request, error, "Не удалось отправить жалобу."); }
}
export const OPTIONS = apiOptions;
