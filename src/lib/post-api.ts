import type { Prisma } from "@prisma/client";

export const postInclude = {
  author: { select: { username: true, displayName: true, avatar: true } },
  comments: {
    orderBy: { createdAt: "asc" },
    include: { author: { select: { username: true } } },
  },
  likes: { select: { user: { select: { username: true } } } },
} satisfies Prisma.PostInclude;

export type PostWithRelations = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export function serializePost(post: PostWithRelations, viewerUsername?: string) {
  const comments = post.comments.map((comment) => ({
    id: comment.id,
    text: comment.content,
    username: comment.isAnonymous ? "Аноним" : comment.author.username,
    isAnonymous: comment.isAnonymous,
    createdAt: comment.createdAt.getTime(),
  }));

  return {
    id: Number(post.id),
    named: !post.isAnonymous,
    author: post.isAnonymous ? "Аноним" : post.author.displayName || post.author.username,
    authorUsername: post.author.username,
    avatar: post.author.avatar ?? undefined,
    city: post.city,
    minutes: Math.max(0, Math.floor((Date.now() - post.createdAt.getTime()) / 60_000)),
    createdAt: post.createdAt.getTime(),
    text: post.content,
    question: post.question ?? undefined,
    image: post.image ?? undefined,
    imageAlt: post.imageAlt ?? undefined,
    poll: post.poll ?? undefined,
    likes: post.likesCount,
    comments,
    legacyAnonymousComments: [],
    isOwn: viewerUsername === post.author.username,
    liked: Boolean(viewerUsername && post.likes.some((like) => like.user.username === viewerUsername)),
    saved: false,
    myCommentIndexes: post.comments.flatMap((comment, index) => comment.author.username === viewerUsername ? [index] : []),
  };
}
