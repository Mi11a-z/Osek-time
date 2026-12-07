import type { Prisma, User } from "@prisma/client";
import { parsePoll, pollResults } from "./polls";

export const postInclude = {
  author: { select: { username: true, displayName: true, avatar: true } },
  comments: {
    orderBy: { createdAt: "asc" },
    include: { author: { select: { username: true, avatar: true } } },
  },
  likes: { select: { user: { select: { username: true } } } },
  pollBallots: { select: { userId: true, choices: true } },
  _count: { select: { views: true } },
} satisfies Prisma.PostInclude;

export type PostWithRelations = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export function serializePost(post: PostWithRelations, viewer?: Pick<User, "id" | "username" | "role"> | null, saved = false) {
  const viewerUsername = viewer?.username;
  const staff = viewer?.role === "ADMIN" || viewer?.role === "MODERATOR";
  const revealAuthor = !post.isAnonymous || staff || post.authorId === viewer?.id;
  const poll = parsePoll(post.poll);
  const comments = post.comments.map((comment) => ({
    id: comment.id,
    parentId: comment.parentId ?? undefined,
    text: comment.content,
    username: comment.isAnonymous && !staff && comment.authorId !== viewer?.id ? "" : comment.author.username,
    isAnonymous: comment.isAnonymous,
    avatar: comment.isAnonymous ? undefined : comment.author.avatar ?? undefined,
    createdAt: comment.createdAt.getTime(),
  }));

  return {
    id: Number(post.id),
    named: !post.isAnonymous,
    author: post.isAnonymous ? "Аноним" : post.author.displayName || post.author.username,
    authorUsername: revealAuthor ? post.author.username : undefined,
    avatar: revealAuthor ? post.author.avatar ?? undefined : undefined,
    city: post.city,
    minutes: Math.max(0, Math.floor((Date.now() - post.createdAt.getTime()) / 60_000)),
    createdAt: post.createdAt.getTime(),
    text: post.content,
    question: post.question ?? undefined,
    image: post.image ?? undefined,
    imageAlt: post.imageAlt ?? undefined,
    poll: poll ? pollResults(poll, post.pollBallots, viewer?.id) : undefined,
    likes: post.likesCount,
    views: post._count.views,
    comments,
    legacyAnonymousComments: [],
    isOwn: Boolean(viewer && viewer.id === post.authorId),
    liked: Boolean(viewerUsername && post.likes.some((like) => like.user.username === viewerUsername)),
    saved,
    pinned: post.isPinned,
    myCommentIndexes: post.comments.flatMap((comment, index) => comment.author.username === viewerUsername ? [index] : []),
  };
}
