/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

test("guest cannot like, comment or save; authenticated account can save", async () => {
  let saved = 0;
  let requests = 0;
  const redirects = [];
  const fakeStore = { toggleLocalSaved: () => { saved++; return true; }, setServerIdentity: () => {} };
  const testModule = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync("src/data/local-store.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { module: testModule, exports: testModule.exports, window: { location: { assign: (url) => redirects.push(url) } }, require: (name) => {
    if (name === "react") return {};
    if (name === "./local-state") return { createLocalStore: () => fakeStore, LOCAL_STORAGE_KEY: "test" };
    if (name === "../lib/shared-api") return { sharedApiRequest: async () => { requests++; return { user: { username: "reader", role: "USER" } }; } };
    throw Error(name);
  } });
  const api = testModule.exports;
  assert.equal(api.toggleLocalSaved(1), false);
  assert.equal(api.toggleSharedLike(1), false);
  assert.equal(await api.addSharedComment(1, "test", false), false);
  assert.equal(saved, 0);
  assert.equal(requests, 0);
  assert.deepEqual(redirects, ["/profile", "/profile", "/profile"]);
  await api.refreshSession();
  assert.equal(api.toggleLocalSaved(1), true);
  assert.equal(saved, 1);
});
