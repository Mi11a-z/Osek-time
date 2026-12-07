import { Prisma } from "@prisma/client";
import { apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { messageError, findRecipient, publicRecipient, requireReader, sortedPair } from "@/src/lib/direct-messages";
import { getPrisma } from "@/src/lib/prisma";

type Context = { params: Promise<{ username: string }> };
export async function GET(request: Request, { params }: Context) {
  try {
    const user = await requireReader(request);
    const recipient = await findRecipient((await params).username, user.id);
    const prisma = getPrisma();
    const pair = sortedPair(user.id, recipient.id);
    const conversation = await prisma.directConversation.findUnique({ where: { userAId_userBId: pair }, select: { id: true } });
    const before = new URL(request.url).searchParams.get("before");
    if (before && !/^[a-z0-9]{1,191}$/i.test(before)) throw new ApiError(400, "Некорректная страница сообщений.");
    if (before && (!conversation || !await prisma.directMessage.findFirst({ where: { id: before, conversationId: conversation.id }, select: { id: true } }))) throw new ApiError(404, "Сообщение не найдено.");
    const [messages, blockedByMe, blockedByOther] = await Promise.all([
      conversation ? prisma.directMessage.findMany({ where: { conversationId: conversation.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 51, ...(before ? { cursor: { id: before }, skip: 1 } : {}), select: { id: true, content: true, createdAt: true, senderId: true, readAt: true } }) : [],
      prisma.directBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: recipient.id } } }),
      prisma.directBlock.findUnique({ where: { blockerId_blockedId: { blockerId: recipient.id, blockedId: user.id } } }),
    ]);
    const hasMore = messages.length > 50;
    return apiJson(request, { recipient: publicRecipient(recipient), blockedByMe: Boolean(blockedByMe), canSend: !blockedByMe && !blockedByOther, hasMore, messages: messages.slice(0, 50).reverse().map((m) => ({ id: m.id, text: m.content, createdAt: m.createdAt.toISOString(), own: m.senderId === user.id, read: Boolean(m.readAt) })) });
  } catch (error) { return messageError(request, error, "Не удалось открыть диалог."); }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireUser(request);
    const recipient = await findRecipient((await params).username, user.id);
    const body = await readJson(request, 12_000);
    if (!isRecord(body) || typeof body.text !== "string" || !body.text.trim() || body.text.trim().length > 2000 || typeof body.clientId !== "string" || !/^[a-f0-9-]{36}$/i.test(body.clientId)) throw new ApiError(400, "Введите сообщение длиной до 2000 символов.");
    const text = body.text.trim();
    const clientId = body.clientId;
    const prisma = getPrisma();
    const pair = sortedPair(user.id, recipient.id);
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.directMessage.findUnique({ where: { senderId_clientId: { senderId: user.id, clientId } }, select: { id: true, conversation: { select: { userAId: true, userBId: true } } } });
      if (existing) {
        if (existing.conversation.userAId !== pair.userAId || existing.conversation.userBId !== pair.userBId) throw new ApiError(409, "Повторный запрос относится к другому диалогу.");
        return existing.id;
      }
      const block = await tx.directBlock.findFirst({ where: { OR: [{ blockerId: user.id, blockedId: recipient.id }, { blockerId: recipient.id, blockedId: user.id }] }, select: { blockerId: true } });
      if (block) throw new ApiError(403, "Отправка сообщений этому пользователю недоступна.");
      const recent = await tx.directMessage.count({ where: { senderId: user.id, createdAt: { gte: new Date(Date.now() - 60_000) } } });
      if (recent >= 30) throw new ApiError(429, "Слишком много сообщений. Попробуйте позже.");
      const conversation = await tx.directConversation.upsert({ where: { userAId_userBId: pair }, create: pair, update: { updatedAt: new Date() }, select: { id: true } });
      const message = await tx.directMessage.create({ data: { conversationId: conversation.id, senderId: user.id, clientId, content: text }, select: { id: true } });
      return message.id;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return apiJson(request, { id: result }, 201);
  } catch (error) { return messageError(request, error, "Не удалось отправить сообщение. Попробуйте ещё раз."); }
}
export const OPTIONS = apiOptions;
