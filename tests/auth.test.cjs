/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
const crypto = require('../src/lib/auth-crypto.ts');
const api = require('../src/lib/api-response.ts');
test('salted scrypt verifies correct password only, legacy accounts cannot log in', async () => {
  const hash = await crypto.hashPassword('a long password phrase');
  assert.notEqual(hash, await crypto.hashPassword('a long password phrase'));
  assert.equal(await crypto.verifyPassword('a long password phrase', hash), true);
  assert.equal(await crypto.verifyPassword('wrong password phrase', hash), false);
  assert.equal(await crypto.verifyPassword('a long password phrase', null), false);
  assert.equal(crypto.validPassword('short'), false);
  assert.equal(crypto.validPassword('x'.repeat(129)), false);
  const token = crypto.newSessionToken();
  assert.equal(token.length, 43);
  assert.equal(crypto.hashToken(token).length, 64);
  assert.notEqual(crypto.hashToken(token), token);
});
test('HTTPS, exact origins and CSRF header required; CORS never uses wildcard', () => {
  process.env.APP_PUBLIC_URL = 'https://example.invalid';
  process.env.APP_ALLOWED_ORIGINS = 'http://localhost:3000';
  const make = (origin, header = '1', url = 'https://example.invalid/api/auth/login') => new Request(url, { method: 'POST', headers: { origin, 'x-osek-request': header, 'content-type': 'application/json' }, body: '{}' });
  assert.doesNotThrow(() => api.requireMutation(make('http://localhost:3000')));
  assert.throws(() => api.requireMutation(make('https://evil.invalid')));
  assert.throws(() => api.requireMutation(make('http://localhost:3000', '')));
  assert.throws(() => api.requireMutation(make('http://localhost:3000', '1', 'http://example.invalid/api/auth/login')));
  assert.equal(api.apiOptions(make('https://evil.invalid')).status, 403);
  const response = api.apiJson(make('http://localhost:3000'), {});
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
