import { apiError, apiJson, apiOptions, ApiError, isRecord, readJson } from "@/src/lib/api-response";
import { requireUser } from "@/src/lib/auth";
import { parsePoll, validChoices } from "@/src/lib/polls";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    if (!/^\d{1,16}$/.test(id) || BigInt(id) <= BigInt(0) || BigInt(id) > BigInt(Number.MAX_SAFE_INTEGER)) throw new ApiError(400, "Некорректный номер публикации.");
    const body = await readJson(request);
    if (!isRecord(body)) throw new ApiError(400, "Некорректный запрос.");
    const prisma = getPrisma();
    const postId = BigInt(id);
    const post = await prisma.post.findFirst({ where: { id: postId, isHidden: false }, select: { poll: true } });
    const poll = parsePoll(post?.poll);
    if (!poll) throw new ApiError(404, "Опрос не найден.");
    if (poll.closesAt <= Date.now()) throw new ApiError(400, "Опрос уже завершён.");
    if (!validChoices(body.choices, poll)) throw new ApiError(400, "Выберите допустимые варианты ответа.");
    try {
      await prisma.pollBallot.create({ data: { postId, userId: user.id, choices: body.choices } });
    } catch (error) {
      if (isRecord(error) && error.code === "P2002") throw new ApiError(409, "Вы уже проголосовали в этом опросе.");
      throw error;
    }
    return apiJson(request, { voted: true }, 201);
  } catch (error) { return apiError(request, error, "Не удалось сохранить голос."); }
}
export const OPTIONS = apiOptions;
