import type { User } from "@prisma/client";
import { getPrisma } from "./prisma";
import { ApiError, requireHttps, requireMutation } from "./api-response";
import { hashToken, newSessionToken } from "./auth-crypto";

export const SESSION_COOKIE = "__Host-osek-session";
const lifetime = 7 * 24 * 60 * 60;
export function sessionToken(request: Request) {
  const value = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
}
export function sessionCookie(token: string, clear = false) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${clear ? 0 : lifetime}`;
}
export function isBanned(user: Pick<User, "status" | "bannedUntil">) {
  return user.status === "BANNED" && (!user.bannedUntil || user.bannedUntil.getTime() > Date.now());
}
export async function currentUser(request: Request) {
  const token = sessionToken(request);
  if (!token) return null;
  requireHttps(request);
  const session = await getPrisma().session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;
  return session.user;
}
export async function requireUser(request: Request) {
  requireMutation(request);
  const user = await currentUser(request);
  if (!user) throw new ApiError(401, "Войдите в аккаунт, чтобы продолжить.");
  return user;
}
export async function requireActiveUser(request: Request) {
  const user = await requireUser(request);
  if (isBanned(user)) throw new ApiError(403, "Аккаунт заблокирован. Создание и редактирование публикаций и комментариев недоступно до окончания блокировки.");
  return user;
}
export function publicUser(user: User) {
  return { id: user.id, username: user.username, name: user.displayName || user.username, city: user.city, country: user.country, bio: user.bio, avatar: user.avatar, role: user.role, recoveryEmail: user.recoveryEmail };
}
export async function startSession(request: Request, userId: string) {
  const prisma = getPrisma();
  const token = newSessionToken();
  const previous = sessionToken(request);
  await prisma.$transaction(async (tx) => {
    if (previous) await tx.session.deleteMany({ where: { tokenHash: hashToken(previous) } });
    await tx.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
    await tx.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + lifetime * 1000) } });
  });
  return sessionCookie(token);
}
export async function throttleAuth(username: string) {
  const prisma = getPrisma();
  const now = Date.now();
  await prisma.authThrottle.deleteMany({ where: { expiresAt: { lte: new Date(now) } } });
  // Shared, persistent counters; no trust in client-supplied IP headers.
  for (const [scope, windowMs, limit] of [["global", 60_000, 30], [hashToken(username), 900_000, 10]] as const) {
    const bucket = Math.floor(now / windowMs);
    const result = await prisma.authThrottle.upsert({
      where: { key: `${scope}:${bucket}` },
      create: { key: `${scope}:${bucket}`, expiresAt: new Date((bucket + 1) * windowMs), attempts: 1 },
      update: { attempts: { increment: 1 } },
    });
    if (result.attempts > limit) throw new ApiError(429, "Слишком много попыток. Попробуйте позже.");
  }
}
