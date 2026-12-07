import { apiJson, ApiError, requireHttps, validUsername } from "./api-response";
import { currentUser } from "./auth";
import { getPrisma } from "./prisma";

export async function requireReader(request: Request) {
  requireHttps(request);
  const user = await currentUser(request);
  if (!user) throw new ApiError(401, "Войдите в аккаунт, чтобы открыть сообщения.");
  return user;
}

export async function findRecipient(username: string, userId: string) {
  if (!validUsername(username)) throw new ApiError(404, "Пользователь не найден.");
  const recipient = await getPrisma().user.findUnique({ where: { username: username.toLowerCase() }, select: { id: true, username: true, displayName: true, avatar: true, status: true, bannedUntil: true } });
  if (!recipient || (recipient.status === "BANNED" && (!recipient.bannedUntil || recipient.bannedUntil > new Date()))) throw new ApiError(404, "Пользователь не найден.");
  if (recipient.id === userId) throw new ApiError(400, "Нельзя написать самому себе.");
  return recipient;
}

export function sortedPair(first: string, second: string) {
  return first < second ? { userAId: first, userBId: second } : { userAId: second, userBId: first };
}

export function publicRecipient(user: { username: string; displayName: string; avatar: string | null }) {
  return { username: user.username, name: user.displayName || user.username, avatar: user.avatar };
}

export function messageError(request: Request, error: unknown, fallback: string) {
  if (error instanceof ApiError) return apiJson(request, { error: error.message }, error.status);
  if (error instanceof SyntaxError) return apiJson(request, { error: "Некорректный запрос." }, 400);
  // Database errors can include message content; never write them to server logs.
  return apiJson(request, { error: fallback }, 503);
}
