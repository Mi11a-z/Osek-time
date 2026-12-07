import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { getPrisma } from "@/src/lib/prisma";

export async function GET(request: Request) {
  const actor = await currentUser(request);
  if (!actor || actor.role !== "ADMIN") return NextResponse.json({ error: "Доступ запрещён." }, { status: 403 });
  try {
    const reports = await getPrisma().report.findMany({
      include: { reporter: { select: { username: true } }, post: { include: { author: { select: { username: true, displayName: true } } } } },
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return NextResponse.json({ reports: reports.map((report) => ({
      id: report.id, postId: Number(report.postId), postText: report.post.content,
      postAuthor: report.post.isAnonymous ? "Аноним" : report.post.author.displayName || report.post.author.username,
      authorId: report.post.isAnonymous ? null : report.post.author.username,
      accountUsername: report.post.isAnonymous ? undefined : report.post.author.username,
      reason: report.reason, details: report.details, reporter: report.reporter.username,
      createdAt: report.createdAt.getTime(), status: report.status === "NEW" ? "new" : "resolved",
      resolution: report.status === "NEW" ? undefined : "Рассмотрено администратором",
    })) });
  } catch {
    return NextResponse.json({ error: "Не удалось загрузить жалобы из базы данных." }, { status: 500 });
  }
}
