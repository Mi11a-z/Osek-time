/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

let role = "ADMIN";
let calls = [];
const filename = path.resolve(__dirname, "../src/app/api/admin/message-reports/route.ts");
const route = new Module(filename, module);
route.filename = filename;
route.paths = module.paths;
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
route.require = (name) => {
  if (name === "@/src/lib/api-response") return { ApiError, validUsername: (v) => /^[a-z0-9_.]{3,20}$/i.test(v), apiJson: (_req, body, status = 200) => Response.json(body, { status }), apiOptions: () => new Response() };
  if (name === "@/src/lib/direct-messages") return { requireReader: async () => ({ role }), messageError: (_req, error) => Response.json({ error: error.message }, { status: error.status || 503 }) };
  if (name === "@/src/lib/prisma") return { getPrisma: () => ({ directMessageReport: { findMany: async (query) => { calls.push(query); return []; } } }) };
  return require(name);
};
route._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);

test("moderators can request all reports about a specified sender", async () => {
  role = "MODERATOR"; calls = [];
  const response = await route.exports.GET(new Request("https://example.test/api/admin/message-reports?username=User_12"));
  assert.equal(response.status, 200);
  assert.deepEqual(calls[0].where, { message: { sender: { username: "user_12" } } });
  assert.equal(calls[0].take, undefined);
});

test("ordinary users cannot access reports even with a username filter", async () => {
  role = "USER"; calls = [];
  const response = await route.exports.GET(new Request("https://example.test/api/admin/message-reports?username=user_12"));
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
});

test("invalid sender names are rejected", async () => {
  role = "ADMIN"; calls = [];
  const response = await route.exports.GET(new Request("https://example.test/api/admin/message-reports?username=bad%2Fname"));
  assert.equal(response.status, 400);
  assert.equal(calls.length, 0);
});
