import { posts as demoPosts } from "../data/posts";
import { getPrisma } from "./prisma";

let seeded: Promise<void> | undefined;

export async function ensureDemoPosts() {
  if (!seeded) {
    seeded = (async () => {
      const prisma = getPrisma();
      for (const post of demoPosts) {
        const username = (post.authorUsername ?? `demo_user_${post.id}`).toLowerCase();
        const author = await prisma.user.upsert({
          where: { username },
          update: {},
          create: {
            username,
            displayName: post.author,
            city: post.city,
            passwordHash: null,
          },
        });

        await prisma.post.upsert({
          where: { id: BigInt(post.id) },
          update: {},
          create: {
            id: BigInt(post.id),
            authorId: author.id,
            content: post.text,
            city: post.city,
            question: post.question,
            image: post.image,
            imageAlt: post.imageAlt,
            isAnonymous: !post.named,
            likesCount: post.likes,
            createdAt: new Date(Date.now() - post.minutes * 60_000),
          },
        });
      }
    })().catch((error) => {
      seeded = undefined;
      throw error;
    });
  }
  await seeded;
}
