import { apiError, apiJson, apiOptions, ApiError, validUsername } from "@/src/lib/api-response";
import { isBanned } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

const publicFields = { username: true, displayName: true, avatar: true, city: true, country: true, bio: true } as const;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const username = params.get("username");
    if (username !== null) {
      if (!validUsername(username)) throw new ApiError(404, "Профиль не найден.");
      const user = await getPrisma().user.findUnique({ where: { username: username.toLowerCase() }, select: { ...publicFields, status: true, bannedUntil: true } });
      if (!user) throw new ApiError(404, "Профиль не найден.");
      const { status, bannedUntil, ...publicUser } = user;
      const banned = isBanned({ status, bannedUntil });
      return apiJson(request, { user: { ...publicUser, banned, bannedUntil: banned ? bannedUntil?.toISOString() ?? null : null } });
    }
    const query = (params.get("q") ?? "").trim();
    if (!query || query.length > 100) return apiJson(request, { users: [] });
    const users = await getPrisma().user.findMany({
      where: { status: "ACTIVE", OR: [{ username: { contains: query } }, { displayName: { contains: query } }] },
      select: publicFields,
      take: 4,
      orderBy: { username: "asc" },
    });
    return apiJson(request, { users });
  } catch (error) {
    return apiError(request, error, "Не удалось загрузить пользователей.");
  }
}

export function OPTIONS(request: Request) { return apiOptions(request); }
