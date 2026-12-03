/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
const { parsePoll, validChoices, pollResults } = require("../src/lib/polls.ts");
test("validate polls and ballots", () => {
  const poll = parsePoll({ question: "Куда?", options: ["Парк", "Музей"], multiple: false, closesAt: Date.now() + 10000 });
  assert.ok(poll);
  assert.equal(parsePoll({ ...poll, options: ["один"] }), null);
  assert.equal(validChoices([0], poll), true);
  assert.equal(validChoices([0, 1], poll), false);
  assert.equal(validChoices([0, 0], { ...poll, multiple: true }), false);
  assert.equal(validChoices([2], poll), false);
  assert.equal(validChoices([0, 1], { ...poll, multiple: true }), true);
});
test("count voters separately from selected options and hide results until eligible", () => {
  const poll = { question: "Выбор", options: ["A", "B"], multiple: true, closesAt: Date.now() + 10000 };
  const ballots = [{ userId: "a", choices: [0, 1] }, { userId: "b", choices: [0] }];
  assert.deepEqual(pollResults(poll, ballots, "a").votes, [2, 1]);
  assert.equal(pollResults(poll, ballots, "a").voters, 2);
  assert.deepEqual(pollResults(poll, ballots, "c").votes, [0, 0]);
  assert.deepEqual(pollResults({ ...poll, closesAt: 0 }, ballots).votes, [2, 1]);
});
