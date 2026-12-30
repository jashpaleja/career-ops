// Adding a skipped posting again brings its inbox row back (restoreSkipped).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { captureJd } from '../capture-jd.mjs';

const URL_A = 'https://example.com/jobs/1';
const ROW = `${URL_A} | Acme | Engineer | Toronto | posted: 2026-01-01`;

async function capture(t, pipeline, input) {
  const dataRoot = mkdtempSync(path.join(tmpdir(), 'capture-restore-'));
  t.after(() => rmSync(dataRoot, { recursive: true, force: true }));
  mkdirSync(path.join(dataRoot, 'data'));
  const file = path.join(dataRoot, 'data', 'pipeline.md');
  writeFileSync(file, pipeline);
  const run = (extra = {}) => captureJd({ dataRoot, restoreSkipped: true, ...input, ...extra });
  return { run, read: () => readFileSync(file, 'utf8') };
}

test('a skipped link goes back to open, keeping its details, even with a tracking parameter', async (t) => {
  const { run, read } = await capture(t, `## Pending\r\n\r\n- [x] ${ROW}\r\n- [x] https://example.com/jobs/2 | B | C\r\n`, { url: `${URL_A}?utm_source=x`, text: 'The job text.' });
  const result = await run();
  assert.equal(result.restored, true);
  assert.equal(result.url, URL_A);
  assert.match(readFileSync(result.capture, 'utf8'), /The job text\./);
  assert.equal(read(), `## Pending\r\n\r\n- [ ] ${ROW}\r\n- [x] https://example.com/jobs/2 | B | C\r\n`);
  assert.equal((await run()).restored, undefined, 'an open row needs nothing');
});

test('a skipped url-only row comes back with the pasted text, and loses its note', async (t) => {
  const { run, read } = await capture(t, `## Pending\n- [x] ${URL_A} | Acme | Engineer | note: url only\n`, { url: URL_A, text: 'The job text.' });
  const result = await run();
  assert.equal(result.restored, true);
  assert.equal(result.archived, true);
  assert.equal(read(), `## Pending\n- [ ] ${URL_A} | Acme | Engineer\n`);
});

test('evaluated, failed, expired and open rows are left alone, and so is everything without the option', async (t) => {
  for (const [text, extra] of [
    [`## Pending\n\n## Processed\n- [x] #12 | ${ROW}\n`],
    [`## Pending\n- [x] ${ROW}\n\n## Processed\n- [x] #12 | ${ROW}\n`],
    [`## Pending\n\n## Processed\n- [x] ${ROW}\n`],
    [`## Pending\n- [!] ${ROW}\n`],
    [`## Pending\n- [x] ~~${ROW}~~\n`],
    [`## Pending\n- [ ] ${ROW}\n`],
    [`## Pending\n- [x] ${ROW}\n`, { restoreSkipped: false }],
  ]) {
    const { run, read } = await capture(t, text, { url: URL_A });
    const result = await run(extra);
    assert.equal(result.duplicate, true, text);
    assert.equal(result.restored, undefined, text);
    assert.equal(read(), text);
  }
});

test('a skipped pasted job description comes back too', async (t) => {
  const { run, read } = await capture(t, '## Pending\n', { source: 'pasted', text: 'Build things. '.repeat(30) });
  const { reference } = await run();
  assert.match(read(), /- \[ \] local:jds\//);
  const { run: again, read: readAgain } = await capture(t, `## Pending\n- [x] ${reference}\n`, { source: 'pasted', text: 'Build things. '.repeat(30) });
  assert.equal((await again()).restored, true);
  assert.equal(readAgain(), `## Pending\n- [ ] ${reference}\n`);
});
