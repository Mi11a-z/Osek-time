/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
const { addSearchHistory, parseSearchHistory } = require("../src/data/search-history.ts");
test("history handles invalid storage and keeps recent distinct queries", () => {
  assert.deepEqual(parseSearchHistory("broken"), []);
  assert.deepEqual(parseSearchHistory('{"x":1}'), []);
  assert.deepEqual(addSearchHistory([{ kind: "query", value: "кофе" }, { kind: "query", value: "Астана" }], { kind: "query", value: " КОФЕ " }), [{ kind: "query", value: "КОФЕ" }, { kind: "query", value: "Астана" }]);
  assert.equal(addSearchHistory(["1", "2", "3", "4", "5", "6"].map((value) => ({ kind: "query", value })), { kind: "query", value: "новый" }).length, 6);
  assert.deepEqual(parseSearchHistory('["кофе", null, ""]'), [{ kind: "query", value: "кофе" }]);
  assert.deepEqual(addSearchHistory([{ kind: "user", username: "aba1" }], { kind: "user", username: "ABA1" }), [{ kind: "user", username: "aba1" }]);
  assert.deepEqual(parseSearchHistory('[{"kind":"user","username":"aba1"},{"kind":"user","username":"../../admin"}]'), [{ kind: "user", username: "aba1" }]);
  const entries = [{ kind: "tag", value: "#кофе" }, { kind: "city", value: "Алматы" }, { kind: "post", id: 123 }];
  assert.deepEqual(parseSearchHistory(JSON.stringify(entries)), entries);
  assert.deepEqual(addSearchHistory(entries, { kind: "tag", value: "#КОФЕ" }), entries);
  assert.deepEqual(parseSearchHistory('[{"kind":"post","id":-1},{"kind":"tag","value":"#a b"}]'), []);
});
