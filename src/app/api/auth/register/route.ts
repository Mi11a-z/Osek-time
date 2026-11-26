import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation, validUsername } from "@/src/lib/api-response";
import { hashPassword, validPassword } from "@/src/lib/auth-crypto";
import { throttleAuth } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const body = await readJson(request);
    if (!isRecord(body) || !validUsername(body.username) || !validPassword(body.password)) {
      throw new ApiError(400, "Ник: 3–20 латинских букв, цифр, точек или _. Пароль: 12–128 символов.");
    }
    if ("role" in body || "status" in body || "passwordHash" in body) throw new ApiError(400, "Недопустимые поля регистрации.");
    const username = body.username.toLowerCase();
    await throttleAuth(username);
    const passwordHash = await hashPassword(body.password);
    try {
      await getPrisma().user.create({ data: { username, displayName: username, passwordHash, role: "USER", status: "ACTIVE" } });
    } catch (error) {
      if (isRecord(error) && error.code === "P2002") throw new ApiError(409, "Этот ник уже занят. Выберите другой или войдите.");
      throw error;
    }
    // Separate login makes cookie failures retryable without re-registering an account.
    return apiJson(request, { registered: true }, 201);
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
