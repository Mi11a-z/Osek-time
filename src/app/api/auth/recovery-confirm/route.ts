import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation } from "@/src/lib/api-response";
import { currentUser, throttleAuth } from "@/src/lib/auth";
import { hashPassword, hashToken, validPassword } from "@/src/lib/auth-crypto";
import { getPrisma } from "@/src/lib/prisma";
import { validRecoveryToken } from "@/src/lib/recovery";

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const body = await readJson(request);
    if (!isRecord(body) || !validRecoveryToken(body.token)) throw new ApiError(400, "Ссылка недействительна или устарела.");
    await throttleAuth(`recovery-token:${hashToken(body.token)}`);
    const prisma = getPrisma();
    const tokenHash = hashToken(body.token);
    const record = await prisma.recoveryToken.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!record || record.expiresAt <= new Date()) throw new ApiError(400, "Ссылка недействительна или устарела.");
    if (record.purpose === "verify-email") {
      const actor = await currentUser(request);
      if (!actor || actor.id !== record.userId) throw new ApiError(401, "Войдите в тот аккаунт, для которого подтверждаете почту.");
      try {
        await prisma.$transaction(async (tx) => {
          const consumed = await tx.recoveryToken.deleteMany({ where: { tokenHash, purpose: "verify-email", expiresAt: { gt: new Date() } } });
          if (!consumed.count) throw new ApiError(400, "Ссылка недействительна или устарела.");
          await tx.user.update({ where: { id: record.userId }, data: { recoveryEmail: record.email } });
          await tx.recoveryToken.deleteMany({ where: { userId: record.userId } });
        });
      } catch (error) { if (isRecord(error) && error.code === "P2002") throw new ApiError(409, "Эта почта уже привязана к другому аккаунту."); throw error; }
      return apiJson(request, { purpose: "verify-email" });
    }
    if (record.purpose !== "reset-password" || !validPassword(body.password)) throw new ApiError(400, "Введите новый пароль от 12 до 128 символов.");
    const passwordHash = await hashPassword(body.password);
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.recoveryToken.deleteMany({ where: { tokenHash, purpose: "reset-password", expiresAt: { gt: new Date() }, user: { recoveryEmail: record.email } } });
      if (!consumed.count) throw new ApiError(400, "Ссылка недействительна или устарела.");
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: record.userId } });
      await tx.recoveryToken.deleteMany({ where: { userId: record.userId } });
    });
    return apiJson(request, { purpose: "reset-password" });
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
