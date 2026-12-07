/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const ts = require("typescript");
const originalLoad = Module._load;
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
let viewer = null;
const prisma = { user: { findUnique: async ({ where }) => where.username === "bob" ? { id: "b", username: "bob", displayName: "Bob", avatar: null, status: "ACTIVE", bannedUntil: null } : null } };
const actualResponse = require("../src/lib/api-response.ts");
let actualDirect;
Module._load = function(request, parent, isMain) {
  if (request === "@/src/lib/api-response" || request === "./api-response") return actualResponse;
  if (request === "@/src/lib/direct-messages") return actualDirect;
  if (request === "@/src/lib/auth" || request === "./auth") return { currentUser: async () => viewer, requireUser: async () => { if (!viewer) throw new actualResponse.ApiError(401, "Войдите"); return viewer; } };
  if (request === "@/src/lib/prisma" || request === "./prisma") return { getPrisma: () => prisma };
  return originalLoad.call(this, request, parent, isMain);
};
// Load helper again with mocks so authorization and the database are controllable.
const helper = require("../src/lib/direct-messages.ts");
actualDirect = helper;
const reportRoute = require("../src/app/api/messages/[username]/report/route.ts");
const adminRoute = require("../src/app/api/admin/message-reports/route.ts");
const messageRoute = require("../src/app/api/messages/[username]/route.ts");
process.env.APP_PUBLIC_URL = "https://example.invalid";
test("a reader must have a real session and pairs are canonical", async () => {
  viewer = null;
  await assert.rejects(helper.requireReader(new Request("https://example.invalid/api/messages")), (error) => error.status === 401);
  assert.deepEqual(helper.sortedPair("b", "a"), { userAId: "a", userBId: "b" });
  assert.deepEqual(helper.sortedPair("a", "b"), { userAId: "a", userBId: "b" });
});
test("ordinary accounts cannot access moderator reports", async () => {
  viewer = { id: "a", role: "USER" };
  const response = await adminRoute.GET(new Request("https://example.invalid/api/admin/message-reports"));
  assert.equal(response.status, 403);
});
test("a report cannot target another conversation or the reporter's own message", async () => {
  viewer = { id: "a", role: "USER" };
  let query;
  prisma.directMessage = { findFirst: async (args) => { query = args; return null; } };
  const request = new Request("https://example.invalid/api/messages/bob/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messageId: "message123", reason: "спам" }) });
  const response = await reportRoute.POST(request, { params: Promise.resolve({ username: "bob" }) });
  assert.equal(response.status, 404);
  assert.equal(query.where.senderId, "b");
  assert.deepEqual(query.where.conversation, { userAId: "a", userBId: "b" });
});
test("blocked users cannot send and retrying a sent message does not duplicate it", async () => {
  viewer = { id: "a", role: "USER" };
  let createCount = 0;
  let existing = null;
  let blocked = true;
  const tx = {
    directMessage: {
      findUnique: async () => existing,
      count: async () => 0,
      create: async () => { createCount++; return { id: "sent1" }; },
    },
    directBlock: { findFirst: async () => blocked ? { blockerId: "b" } : null },
    directConversation: { upsert: async () => ({ id: "conversation1" }) },
  };
  prisma.$transaction = async (callback) => callback(tx);
  const request = () => new Request("https://example.invalid/api/messages/bob", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: "Привет", clientId: "a0000000-0000-4000-8000-000000000000" }) });
  const context = () => ({ params: Promise.resolve({ username: "bob" }) });
  assert.equal((await messageRoute.POST(request(), context())).status, 403);
  assert.equal(createCount, 0);
  blocked = false;
  assert.equal((await messageRoute.POST(request(), context())).status, 201);
  assert.equal(createCount, 1);
  existing = { id: "sent1", conversation: { userAId: "a", userBId: "b" } };
  assert.equal((await messageRoute.POST(request(), context())).status, 201);
  assert.equal(createCount, 1);
  existing = { id: "sent1", conversation: { userAId: "a", userBId: "c" } };
  assert.equal((await messageRoute.POST(request(), context())).status, 409);
});
test("opening a thread fetches only the signed-in user's conversation", async () => {
  viewer = { id: "a", role: "USER" };
  let conversationQuery;
  let messageQuery;
  prisma.directConversation = { findUnique: async (args) => { conversationQuery = args; return { id: "ab" }; } };
  prisma.directMessage = { findMany: async (args) => { messageQuery = args; return []; } };
  prisma.directBlock = { findUnique: async () => null };
  const response = await messageRoute.GET(new Request("https://example.invalid/api/messages/bob"), { params: Promise.resolve({ username: "bob" }) });
  assert.equal(response.status, 200);
  assert.deepEqual(conversationQuery.where.userAId_userBId, { userAId: "a", userBId: "b" });
  assert.equal(messageQuery.where.conversationId, "ab");
  viewer = null;
  const denied = await messageRoute.GET(new Request("https://example.invalid/api/messages/bob"), { params: Promise.resolve({ username: "bob" }) });
  assert.equal(denied.status, 401);
});
