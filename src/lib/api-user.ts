import { getPrisma } from "./prisma";
import { validUsername } from "./api-response";

export async function getOrCreateApiUser(input: {
  username: unknown;
  displayName?: unknown;
  city?: unknown;
}) {
  if (!validUsername(input.username)) return null;
  const username = input.username.toLowerCase();
  const displayName = typeof input.displayName === "string" ? input.displayName.trim().slice(0, 100) : username;
  const city = typeof input.city === "string" && input.city.trim() ? input.city.trim().slice(0, 100) : "Астана";
  const prisma = getPrisma();

  // Prototype identity for private Tailscale testing. Add password-based auth before public deployment.
  return prisma.user.upsert({
    where: { username },
    update: { displayName, city },
    create: { username, displayName, city, passwordHash: null },
  });
}
