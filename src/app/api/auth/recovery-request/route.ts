import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation, validUsername } from "@/src/lib/api-response";
import { throttleAuth } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";
import { issueToken, recoveryConfig, sendRecoveryEmail } from "@/src/lib/recovery";

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const body = await readJson(request);
    if (!isRecord(body) || !validUsername(body.username)) throw new ApiError(400, "Введите корректный ник.");
    recoveryConfig();
    const username = body.username.toLowerCase();
    await throttleAuth(`recovery:${username}`);
    const user = await getPrisma().user.findUnique({ where: { username }, select: { id: true, recoveryEmail: true } });
    if (user?.recoveryEmail) {
      try { const token = await issueToken(user.id, user.recoveryEmail, "reset-password"); await sendRecoveryEmail(user.recoveryEmail, "reset-password", token); }
      catch { /* Keep the same response whether the account exists or mail fails. */ }
    }
    return apiJson(request, { ok: true });
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
