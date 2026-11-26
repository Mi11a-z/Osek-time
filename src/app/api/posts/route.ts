import type { Prisma } from "@prisma/client";
import { apiJson, apiOptions, isRecord } from "@/src/lib/api-response";
import { getOrCreateApiUser } from "@/src/lib/api-user";
import { getPrisma } from "@/src/lib/prisma";
import { postInclude, serializePost } from "@/src/lib/post-api";
import { ensureDemoPosts } from "@/src/lib/seed-posts";

export async function GET(request: Request) {
  try {
    await ensureDemoPosts();
    const prisma = getPrisma();
    const viewer = new URL(request.url).searchParams.get("username")?.toLowerCase();
    const posts = await prisma.post.findMany({
      where: { isHidden: false },
      orderBy: { createdAt: "desc" },
      include: postInclude,
    });
    return apiJson(request, posts.map((post) => serializePost(post, viewer)));
  } catch (error) {
    console.error("GET /api/posts failed", error);
    return apiJson(request, { error: "Не удалось загрузить публикации из общей базы." }, 503);
  }
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!isRecord(body)) return apiJson(request, { error: "Некорректные данные поста." }, 400);

    const text = typeof body.text === "string" ? body.text.trim() : "";
    const image = body.image === undefined ? undefined : body.image;
    const poll = body.poll === undefined ? undefined : body.poll;
    if (text.length > 5000 || (typeof image === "string" && image.length > 12_000_000)) {
      return apiJson(request, { error: "Пост или изображение превышает допустимый размер." }, 413);
    }
    if (image !== undefined && (typeof image !== "string" || (!image.startsWith("data:image/") && !/^\/images\/[a-zA-Z0-9_./-]+$/.test(image)))) {
      return apiJson(request, { error: "Недопустимый формат изображения." }, 400);
    }
    if (!text && !image && !poll) return apiJson(request, { error: "Добавьте текст, изображение или опрос." }, 400);
    if (body.isAnonymous !== undefined && typeof body.isAnonymous !== "boolean") return apiJson(request, { error: "Проверьте режим публикации." }, 400);

    const author = await getOrCreateApiUser({ username: body.username, displayName: body.displayName, city: body.city });
    if (!author) return apiJson(request, { error: "Укажите корректный ник аккаунта." }, 400);

    const prisma = getPrisma();
    const post = await prisma.post.create({
      data: {
        authorId: author.id,
        content: text,
        city: typeof body.city === "string" && body.city.trim() ? body.city.trim().slice(0, 100) : author.city,
        question: typeof body.question === "string" ? body.question.trim().slice(0, 300) || null : null,
        image: typeof image === "string" ? image : null,
        imageAlt: typeof body.imageAlt === "string" ? body.imageAlt.trim().slice(0, 1000) || null : null,
        poll: isRecord(poll) ? poll as Prisma.InputJsonValue : undefined,
        isAnonymous: body.isAnonymous === true,
      },
      include: postInclude,
    });
    return apiJson(request, serializePost(post, author.username), 201);
  } catch (error) {
    console.error("POST /api/posts failed", error);
    return apiJson(request, { error: "Не удалось сохранить публикацию." }, 500);
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}
