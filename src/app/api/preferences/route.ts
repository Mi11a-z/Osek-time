import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson, requireMutation } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

const defaults = { theme: "light", searchHistory: [], seenCommentIds: [] };

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const preferences = await getPrisma().userPreferences.findUnique({ where: { userId: user.id } });
    return apiJson(request, preferences ? {
      theme: preferences.theme,
      searchHistory: Array.isArray(preferences.searchHistory) ? preferences.searchHistory : [],
      seenCommentIds: Array.isArray(preferences.seenCommentIds) ? preferences.seenCommentIds : [],
    } : defaults);
  } catch (error) { return apiError(request, error, "Не удалось загрузить настройки аккаунта."); }
}

export async function PATCH(request: Request) {
  try {
    requireMutation(request);
    const user = await requireUser(request);
    const body = await readJson(request, 16_384);
    if (!isRecord(body)) throw new ApiError(400, "Некорректные настройки.");
    const data: { theme?: string; searchHistory?: object[]; seenCommentIds?: string[] } = {};
    if ("theme" in body) {
      if (body.theme !== "light" && body.theme !== "dark" && body.theme !== "new-year") throw new ApiError(400, "Неизвестная тема оформления.");
      data.theme = body.theme;
    }
    if ("searchHistory" in body) {
      if (!Array.isArray(body.searchHistory) || body.searchHistory.length > 6 || body.searchHistory.some((item) => !isRecord(item))) throw new ApiError(400, "Некорректная история поиска.");
      data.searchHistory = body.searchHistory as object[];
    }
    if ("seenCommentIds" in body) {
      if (!Array.isArray(body.seenCommentIds) || body.seenCommentIds.length > 500 || body.seenCommentIds.some((id) => typeof id !== "string" || id.length > 32)) throw new ApiError(400, "Некорректный список уведомлений.");
      data.seenCommentIds = body.seenCommentIds as string[];
    }
    const prisma = getPrisma();
    const current = await prisma.userPreferences.findUnique({ where: { userId: user.id } });
    await prisma.userPreferences.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
    return apiJson(request, {
      theme: data.theme ?? current?.theme ?? defaults.theme,
      searchHistory: data.searchHistory ?? (Array.isArray(current?.searchHistory) ? current.searchHistory : []),
      seenCommentIds: data.seenCommentIds ?? (Array.isArray(current?.seenCommentIds) ? current.seenCommentIds : []),
    });
  } catch (error) { return apiError(request, error, "Не удалось сохранить настройки аккаунта."); }
}

export function OPTIONS(request: Request) { return apiOptions(request); }
