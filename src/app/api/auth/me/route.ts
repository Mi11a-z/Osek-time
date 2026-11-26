import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireHttps, validUsername } from "@/src/lib/api-response";
import { currentUser, publicUser, requireUser, sessionCookie } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    requireHttps(request);
    const user = await currentUser(request);
    const response = apiJson(request, { user: user ? publicUser(user) : null });
    if (!user) response.headers.set("Set-Cookie", sessionCookie("", true));
    return response;
  } catch (error) { return apiError(request, error); }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await readJson(request, 6_000_000);
    if (!isRecord(body)) throw new ApiError(400, "Некорректные данные профиля.");
    const allowed = ["name", "username", "city", "country", "bio", "avatar"];
    if (Object.keys(body).some((key) => !allowed.includes(key))) throw new ApiError(400, "Недопустимые поля профиля.");
    // Username is the public permalink used by follows/reports; keep it stable.
    if (body.username !== undefined && (!validUsername(body.username) || body.username.toLowerCase() !== user.username)) throw new ApiError(400, "Ник аккаунта пока нельзя изменить.");
    const data: { displayName?: string; city?: string; country?: string; bio?: string; avatar?: string | null } = {};
    for (const [field, dbField, max] of [["name", "displayName", 100], ["city", "city", 100], ["country", "country", 100], ["bio", "bio", 1000]] as const) {
      if (body[field] === undefined) continue;
      const value = body[field];
      if (typeof value !== "string" || value.trim().length > max || (field !== "bio" && !value.trim())) throw new ApiError(400, "Проверьте поля профиля.");
      data[dbField] = value.trim();
    }
    if (body.avatar !== undefined) {
      if (body.avatar !== null && (typeof body.avatar !== "string" || body.avatar.length > 5_600_000 || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(body.avatar))) throw new ApiError(400, "Выберите фото PNG, JPEG, WebP или GIF до 4 МБ.");
      data.avatar = body.avatar;
    }
    const updated = await getPrisma().user.update({ where: { id: user.id }, data });
    return apiJson(request, { user: publicUser(updated) });
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
