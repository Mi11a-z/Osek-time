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
  assert.deepEqual(addSearchHistory(["кофе", "Астана"], " КОФЕ "), ["КОФЕ", "Астана"]);
  assert.equal(addSearchHistory(["1", "2", "3", "4", "5", "6"], "новый").length, 6);
  assert.deepEqual(parseSearchHistory('["кофе", null, ""]'), ["кофе"]);
});
