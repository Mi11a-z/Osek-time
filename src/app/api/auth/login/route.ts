import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation, validUsername } from "@/src/lib/api-response";
import { validPassword, verifyPassword } from "@/src/lib/auth-crypto";
import { isBanned, startSession, throttleAuth } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const body = await readJson(request);
    if (!isRecord(body) || !validUsername(body.username) || !validPassword(body.password)) throw new ApiError(401, "Неверный ник или пароль.");
    const username = body.username.toLowerCase();
    await throttleAuth(username);
    const user = await getPrisma().user.findUnique({ where: { username } });
    const verified = await verifyPassword(body.password, user?.passwordHash ?? null);
    if (!user || !verified || isBanned(user)) throw new ApiError(401, "Неверный ник или пароль либо вход недоступен.");
    const cookie = await startSession(request, user.id);
    const response = apiJson(request, { signedIn: true });
    response.headers.set("Set-Cookie", cookie);
    return response;
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
