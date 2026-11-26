import { apiError, apiJson, apiOptions, requireMutation } from "@/src/lib/api-response";
import { sessionCookie, sessionToken } from "@/src/lib/auth";
import { hashToken } from "@/src/lib/auth-crypto";
import { getPrisma } from "@/src/lib/prisma";

export async function POST(request: Request) {
  try {
    requireMutation(request);
    const token = sessionToken(request);
    if (token) await getPrisma().session.deleteMany({ where: { tokenHash: hashToken(token) } });
    const response = apiJson(request, { signedOut: true });
    response.headers.set("Set-Cookie", sessionCookie("", true));
    return response;
  } catch (error) { return apiError(request, error); }
}
export const OPTIONS = apiOptions;
