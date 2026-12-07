import { apiJson, apiOptions, ApiError } from "@/src/lib/api-response";
import { messageError, requireReader } from "@/src/lib/direct-messages";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  try {
    const user = await requireReader(request);
    if (user.role !== "ADMIN" && user.role !== "MODERATOR") throw new ApiError(403, "Доступ запрещён.");
    const reports = await getPrisma().directMessageReport.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { reporter: { select: { username: true } }, message: { select: { content: true, createdAt: true, sender: { select: { username: true } } } } } });
    return apiJson(request, { reports: reports.map((report) => ({ id: report.id, reason: report.reason, createdAt: report.createdAt.toISOString(), reporter: report.reporter.username, sender: report.message.sender.username, text: report.message.content, messageCreatedAt: report.message.createdAt.toISOString() })) });
  } catch (error) { return messageError(request, error, "Не удалось загрузить жалобы."); }
}
export const OPTIONS = apiOptions;
