import { apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { messageError, findRecipient, sortedPair } from "@/src/lib/direct-messages";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ username: string }> }) {
  try {
    const user = await requireUser(request);
    const recipient = await findRecipient((await params).username, user.id);
    const body = await readJson(request);
    if (!isRecord(body) || !Array.isArray(body.ids) || body.ids.length > 50 || !body.ids.every((id: unknown) => typeof id === "string" && /^[a-z0-9]{1,191}$/i.test(id))) throw new ApiError(400, "Некорректный список сообщений.");
    const prisma = getPrisma();
    const pair = sortedPair(user.id, recipient.id);
    const conversation = await prisma.directConversation.findUnique({ where: { userAId_userBId: pair }, select: { id: true } });
    if (conversation) await prisma.directMessage.updateMany({ where: { conversationId: conversation.id, senderId: recipient.id, readAt: null, id: { in: body.ids as string[] } }, data: { readAt: new Date() } });
    return apiJson(request, { ok: true });
  } catch (error) { return messageError(request, error, "Не удалось отметить сообщения прочитанными."); }
}
export const OPTIONS = apiOptions;
