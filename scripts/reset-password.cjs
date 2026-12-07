/* eslint-disable @typescript-eslint/no-require-imports */
/* Owner-only recovery for existing accounts that have no verified email. */
const { createInterface } = require("node:readline");
const { Writable } = require("node:stream");
const { randomBytes, scrypt: scryptCallback } = require("node:crypto");
const { promisify } = require("node:util");
const { PrismaClient } = require("@prisma/client");
const { PrismaMariaDb } = require("@prisma/adapter-mariadb");
require("dotenv/config");

async function hidden(prompt) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("Нужен интерактивный терминал; пароль не передаётся через аргументы или перенаправление.");
  process.stdout.write(prompt);
  const output = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const reader = createInterface({ input: process.stdin, output, terminal: true });
  const value = await new Promise((resolve) => reader.question("", resolve));
  reader.close(); process.stdout.write("\n");
  return value;
}

async function main() {
  const username = process.argv[2]?.toLowerCase();
  if (process.argv.length !== 3 || !username || !/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error("Использование: node scripts/reset-password.cjs НИК");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL не настроен на компьютере владельца.");
  const url = new URL(process.env.DATABASE_URL);
  if (url.protocol !== "mysql:") throw new Error("Неверный формат DATABASE_URL.");
  const password = await hidden("Новый пароль (ввод не отображается): ");
  const confirmation = await hidden("Повторите новый пароль: ");
  if (password !== confirmation || [...password].length < 12 || [...password].length > 128 || Buffer.byteLength(password, "utf8") > 512) throw new Error("Пароли не совпадают или не соответствуют требованиям: от 12 до 128 символов.");
  const salt = randomBytes(16).toString("hex");
  const key = await promisify(scryptCallback)(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 });
  const passwordHash = `scrypt$131072$8$1$${salt}$${key.toString("hex")}`;
  const adapter = new PrismaMariaDb({ host: url.hostname, port: url.port ? Number(url.port) : 3306, user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: decodeURIComponent(url.pathname.replace(/^\/+/, "")), connectionLimit: 1 });
  const prisma = new PrismaClient({ adapter });
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { username }, select: { id: true } });
      if (!user) throw new Error("Аккаунт не найден.");
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.recoveryToken.deleteMany({ where: { userId: user.id } });
    });
    process.stdout.write("Пароль изменён, прежние сессии и ссылки восстановления отозваны.\n");
  } finally { await prisma.$disconnect(); }
}
main().catch((error) => { process.stderr.write(`${error instanceof Error && ["Аккаунт не найден.", "Нужен интерактивный терминал; пароль не передаётся через аргументы или перенаправление.", "DATABASE_URL не настроен на компьютере владельца.", "Неверный формат DATABASE_URL.", "Пароли не совпадают или не соответствуют требованиям: от 12 до 128 символов."].includes(error.message) ? error.message : "Не удалось выполнить сброс. Проверьте настройки и миграцию."}\n`); process.exitCode = 1; });
