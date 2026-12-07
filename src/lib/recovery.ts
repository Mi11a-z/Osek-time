import { ApiError, publicOrigin } from "./api-response";
import { hashToken, newSessionToken } from "./auth-crypto";
import { getPrisma } from "./prisma";

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(email) ? email : null;
}

export function recoveryConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? "465");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;
  if (!host || !user || !pass || !from || ![465, 587].includes(port)) throw new ApiError(503, "Почта для восстановления пока не настроена. Обратитесь к владельцу проекта.");
  const origin = publicOrigin();
  return { host, port, user, pass, from, origin };
}

export async function issueToken(userId: string, email: string, purpose: "verify-email" | "reset-password") {
  const token = newSessionToken();
  const prisma = getPrisma();
  await prisma.recoveryToken.create({ data: { tokenHash: hashToken(token), userId, email, purpose, expiresAt: new Date(Date.now() + 30 * 60_000) } });
  return token;
}

export async function sendRecoveryEmail(email: string, purpose: "verify-email" | "reset-password", token: string) {
  const config = recoveryConfig();
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport({ host: config.host, port: config.port, secure: config.port === 465, requireTLS: true, auth: { user: config.user, pass: config.pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
  const link = `${config.origin}/recover?mode=${purpose === "verify-email" ? "verify" : "reset"}#${token}`;
  try {
    await transport.sendMail({ from: config.from, to: email, subject: purpose === "verify-email" ? "Подтверждение почты Osek Time" : "Восстановление пароля Osek Time", text: `${purpose === "verify-email" ? "Подтвердите почту" : "Задайте новый пароль"}: ${link}\n\nСсылка действует 30 минут и используется один раз. Если вы не отправляли запрос, проигнорируйте письмо.` });
  } finally { transport.close(); }
}

export function validRecoveryToken(value: unknown): value is string { return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value); }
