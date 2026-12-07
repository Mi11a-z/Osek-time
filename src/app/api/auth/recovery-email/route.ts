import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser, throttleAuth } from "@/src/lib/auth";
import { verifyPassword } from "@/src/lib/auth-crypto";
import { issueToken, normalizeEmail, recoveryConfig, sendRecoveryEmail } from "@/src/lib/recovery";

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await readJson(request);
    if (!isRecord(body) || typeof body.password !== "string" || body.password.length > 512) throw new ApiError(400, "Введите текущий пароль и почту.");
    const email = normalizeEmail(body.email);
    if (!email) throw new ApiError(400, "Введите корректный адрес почты.");
    recoveryConfig();
    await throttleAuth(`recovery-email:${user.id}`);
    if (!await verifyPassword(body.password, user.passwordHash)) throw new ApiError(401, "Неверный текущий пароль.");
    const token = await issueToken(user.id, email, "verify-email");
    try { await sendRecoveryEmail(email, "verify-email", token); }
    catch { throw new ApiError(503, "Не удалось отправить письмо. Попробуйте позже."); }
    return apiJson(request, { ok: true });
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
