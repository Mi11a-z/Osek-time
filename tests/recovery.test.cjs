/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const ts = require("typescript");
const original = Module._load;
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
const response = require("../src/lib/api-response.ts");
let consumed = false;
let sessionsDeleted = false;
let newHash = "";
let tokenPurpose = "reset-password";
const db = {
  recoveryToken: { findUnique: async () => consumed ? null : { userId: "owner", email: "owner@example.com", purpose: tokenPurpose, expiresAt: new Date(Date.now() + 30000) } },
  $transaction: async (callback) => callback({
    recoveryToken: { deleteMany: async (args) => { if (args.where.tokenHash) { if (consumed) return { count: 0 }; consumed = true; return { count: 1 }; } return { count: 0 }; } },
    user: { update: async ({ data }) => { newHash = data.passwordHash; } },
    session: { deleteMany: async () => { sessionsDeleted = true; } },
  }),
};
Module._load = function(request, parent, isMain) {
  if (request === "@/src/lib/api-response") return response;
  if (request === "@/src/lib/auth") return { throttleAuth: async () => {}, currentUser: async () => null };
  if (request === "@/src/lib/auth-crypto") return { hashPassword: async () => "hashed", hashToken: (token) => token, validPassword: (password) => typeof password === "string" && password.length >= 12 };
  if (request === "@/src/lib/prisma") return { getPrisma: () => db };
  if (request === "@/src/lib/recovery") return { validRecoveryToken: (token) => typeof token === "string" && token.length === 43 };
  return original.call(this, request, parent, isMain);
};
const { POST } = require("../src/app/api/auth/recovery-confirm/route.ts");
process.env.APP_PUBLIC_URL = "https://example.invalid";
process.env.APP_ALLOWED_ORIGINS = "http://localhost:3000";
function request() { return new Request("https://example.invalid/api/auth/recovery-confirm", { method: "POST", headers: { origin: "http://localhost:3000", "x-osek-request": "1", "content-type": "application/json" }, body: JSON.stringify({ token: "a".repeat(43), password: "a long new password" }) }); }
test("password recovery consumes the link and revokes existing sessions", async () => {
  assert.equal((await POST(request())).status, 200);
  assert.equal(newHash, "hashed");
  assert.equal(sessionsDeleted, true);
  assert.equal((await POST(request())).status, 400);
});
test("email verification requires the same signed-in account", async () => {
  tokenPurpose = "verify-email"; consumed = false;
  assert.equal((await POST(request())).status, 401);
  assert.equal(consumed, false);
});
