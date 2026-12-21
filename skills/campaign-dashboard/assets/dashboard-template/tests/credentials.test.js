import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectWix} from '../lib/wix.js';

test('Wix never makes a request without the current deployment secret', async () => {
  let called = false;
  for (const secret of [undefined, '', '  ']) {
    const env = {WIX_APP_ID:'example', WIX_INSTANCE_ID:'instance', WIX_SITE_ID:'site', WIX_APP_SECRET:secret};
    await assert.rejects(collectWix({env, fetcher:async () => {called = true}}), /configuration missing/);
  }
  assert.equal(called, false);
});

test('Template ships only empty environment entries and no project secrets', () => {
  const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  assert.match(example, /^WIX_APP_SECRET=$/m);
  assert.ok(example.split(/\r?\n/).every(line => !line || /^[A-Z_]+=$/.test(line)));
  assert.doesNotMatch(readFileSync(new URL('../project.json', import.meta.url),'utf8'), /"[^"]*(?:password|secret|token|api_key)"\s*:/i);
});
