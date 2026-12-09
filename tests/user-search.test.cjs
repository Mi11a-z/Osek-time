/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const Module = require("node:module");
const path = require("node:path");

const user = { username: "no_posts", displayName: "Новый пользователь", avatar: null, city: "Астана", country: "Казахстан", bio: "" };
const calls = [];
const prisma = { user: {
  findMany: async (query) => { calls.push(query); return [user]; },
  findFirst: async (query) => { calls.push(query); return query.where.username === user.username ? user : null; },
} };
const filename = path.resolve(__dirname, "../src/app/api/users/route.ts");
const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const route = new Module(filename, module);
route.filename = filename;
route.paths = module.paths;
route.require = (name) => {
  if (name === "@/src/lib/prisma") return { getPrisma: () => prisma };
  if (name === "@/src/lib/api-response") return {
    apiJson: (_request, body, status = 200) => Response.json(body, { status }),
    apiError: (_request, error) => Response.json({ error: error.message }, { status: error.status || 500 }),
    apiOptions: () => new Response(),
    ApiError: class extends Error { constructor(status, message) { super(message); this.status = status; } },
    validUsername: (value) => /^[a-z0-9_.]{3,20}$/i.test(value),
  };
  return require(name);
};
route._compile(compiled, filename);

test("search finds accounts independently of posts and selects only public fields", async () => {
  calls.length = 0;
  const response = await route.exports.GET(new Request("https://example.test/api/users?q=no_posts"));
  assert.deepEqual((await response.json()).users, [user]);
  assert.deepEqual(calls[0].where.OR, [{ username: { contains: "no_posts" } }, { displayName: { contains: "no_posts" } }]);
  assert.equal(calls[0].where.status, "ACTIVE");
  assert.equal(calls[0].select.passwordHash, undefined);
  assert.equal(calls[0].select.email, undefined);
  assert.equal(calls[0].select.recoveryEmail, undefined);
});

test("a profile without posts can be loaded and missing users return 404", async () => {
  const found = await route.exports.GET(new Request("https://example.test/api/users?username=no_posts"));
  assert.deepEqual((await found.json()).user, user);
  const missing = await route.exports.GET(new Request("https://example.test/api/users?username=missing"));
  assert.equal(missing.status, 404);
});

test("empty searches do not query or list all accounts", async () => {
  calls.length = 0;
  const response = await route.exports.GET(new Request("https://example.test/api/users?q="));
  assert.deepEqual((await response.json()).users, []);
  assert.equal(calls.length, 0);
});
