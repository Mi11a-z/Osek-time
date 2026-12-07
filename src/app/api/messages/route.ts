import { apiJson, apiOptions } from "@/src/lib/api-response";
import { messageError, requireReader, publicRecipient } from "@/src/lib/direct-messages";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    const user = await requireReader(request);
    const prisma = getPrisma();
    const conversations = await prisma.directConversation.findMany({
      where: { OR: [{ userAId: user.id }, { userBId: user.id }], messages: { some: {} } },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 100,
      include: { userA: { select: { username: true, displayName: true, avatar: true } }, userB: { select: { username: true, displayName: true, avatar: true } }, messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1, select: { content: true, createdAt: true, senderId: true } } },
    });
    const unreadGroups = await prisma.directMessage.groupBy({ by: ["conversationId"], where: { conversationId: { in: conversations.map((c) => c.id) }, senderId: { not: user.id }, readAt: null }, _count: { _all: true } });
    const unread = new Map(unreadGroups.map((group) => [group.conversationId, group._count._all]));
    return apiJson(request, { conversations: conversations.map((c) => ({ recipient: publicRecipient(c.userAId === user.id ? c.userB : c.userA), lastMessage: c.messages[0] ? { text: c.messages[0].content, createdAt: c.messages[0].createdAt.toISOString(), own: c.messages[0].senderId === user.id } : null, unread: unread.get(c.id) ?? 0 })) });
  } catch (error) { return messageError(request, error, "Не удалось загрузить диалоги."); }
}
export const OPTIONS = apiOptions;
