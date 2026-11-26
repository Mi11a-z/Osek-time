import type { Prisma } from "@prisma/client";
import { apiJson, apiOptions, apiError, readJson, isRecord } from "@/src/lib/api-response";
import { currentUser, requireUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";
import { postInclude, serializePost } from "@/src/lib/post-api";

export async function GET(request: Request) {
  try {
    const prisma = getPrisma();
    const viewer = await currentUser(request);
    const posts = await prisma.post.findMany({
      where: { isHidden: false },
      orderBy: { createdAt: "desc" },
      include: postInclude,
    });
    return apiJson(request, posts.map((post) => serializePost(post, viewer)));
  } catch (error) {
    return apiError(request, error, "Не удалось загрузить публикации из общей базы.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body: unknown = await readJson(request, 12_100_000);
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


    const prisma = getPrisma();
    const post = await prisma.post.create({
      data: {
        authorId: user.id,
        content: text,
        city: typeof body.city === "string" && body.city.trim() ? body.city.trim().slice(0, 100) : user.city,
        question: typeof body.question === "string" ? body.question.trim().slice(0, 300) || null : null,
        image: typeof image === "string" ? image : null,
        imageAlt: typeof body.imageAlt === "string" ? body.imageAlt.trim().slice(0, 1000) || null : null,
        poll: isRecord(poll) ? poll as Prisma.InputJsonValue : undefined,
        isAnonymous: body.isAnonymous === true,
      },
      include: postInclude,
    });
    return apiJson(request, serializePost(post, user), 201);
  } catch (error) {
    return apiError(request, error, "Не удалось сохранить публикацию.");
  }
}

export function OPTIONS(request: Request) {
  return apiOptions(request);
}
