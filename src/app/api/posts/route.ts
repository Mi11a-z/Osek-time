import type { Prisma } from "@prisma/client";
import { apiJson, apiOptions, apiError, readJson, isRecord } from "@/src/lib/api-response";
import { currentUser, requireActiveUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";
import { postInclude, serializePost } from "@/src/lib/post-api";
import { parsePoll } from "@/src/lib/polls";

export async function GET(request: Request) {
  try {
    const prisma = getPrisma();
    const viewer = await currentUser(request);
    const [posts, savedRows] = await Promise.all([prisma.post.findMany({
      where: { isHidden: false },
      orderBy: { createdAt: "desc" },
      include: postInclude,
    }), viewer ? prisma.savedPost.findMany({ where: { userId: viewer.id }, select: { postId: true } }) : Promise.resolve([])]);
    const savedIds = new Set(savedRows.map((row) => Number(row.postId)));
    return apiJson(request, posts.map((post) => serializePost(post, viewer, savedIds.has(Number(post.id)))));
  } catch (error) {
    return apiError(request, error, "Не удалось загрузить публикации из общей базы.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireActiveUser(request);
    const body: unknown = await readJson(request, 12_100_000);
    if (!isRecord(body)) return apiJson(request, { error: "Некорректные данные поста." }, 400);

    const text = typeof body.text === "string" ? body.text.trim() : "";
    const image = body.image === undefined ? undefined : body.image;
    const poll = body.poll === undefined ? undefined : body.poll;
    const definition = poll === undefined ? undefined : parsePoll(poll);
    if (poll !== undefined && (!definition || !isRecord(poll) || ![24, 72, 168].includes(Number(poll.durationHours)))) return apiJson(request, { error: "Проверьте вопрос, варианты и срок опроса." }, 400);
    const serverPoll = definition && isRecord(poll) ? { ...definition, closesAt: Date.now() + Number(poll.durationHours) * 3_600_000 } : undefined;
    if (text.length > 500) {
      return apiJson(request, { error: "Текст публикации не должен превышать 500 символов." }, 400);
    }
    if (typeof image === "string" && image.length > 12_000_000) {
      return apiJson(request, { error: "Изображение превышает допустимый размер." }, 413);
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
        poll: serverPoll as Prisma.InputJsonValue | undefined,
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
