import test from 'node:test';
import assert from 'node:assert/strict';
import { extractRecords, extractWithBackup, GroqError, stripContactNumbers } from '../api/_groq.js';
import handler from '../api/parse.js';

const RECORD = {
  train: '12137', date: '26/11/2026', name: 'AMIT VERMA', pnr: '8412345678',
  noOfBerth: '3A-2', destination: 'LTT-PRYJ', requestFrom: 'GM', priority: 'Important',
};

const okResponse = (records) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ message: { content: JSON.stringify({ records }) } }] }),
});

test('labelled phone numbers are removed, and a bare PNR is kept', () => {
  const out = stripContactNumbers('PNR 8412345678\nMob 9876543210\nMobile no: 98765 43210\nContact +91 98765-43210\nPh. 9123456780\ncall +91 91234 56789');
  assert.ok(out.includes('8412345678'), 'PNR stays');
  ['9876543210', '98765 43210', '98765-43210', '9123456780', '91234 56789'].forEach((number) => {
    assert.ok(!out.includes(number), `${number} removed`);
  });
});

test('removes a number labelled Mo no, with or without +91', () => {
  assert.equal(stripContactNumbers('Mo no 9123456780'), 'Mo no [number removed]');
  assert.equal(stripContactNumbers('Mo no +91 9123456780'), 'Mo no [number removed]');
});

test('removing a phone number leaves the next line alone', () => {
  assert.equal(stripContactNumbers('Mob 9876543210\n12137\n8412345678'), 'Mob [number removed]\n12137\n8412345678');
});

test('sends a strict schema, the date, and no phone numbers', async () => {
  let sent;
  const fetchImpl = async (url, options) => {
    sent = { url, headers: options.headers, body: JSON.parse(options.body) };
    return okResponse([RECORD]);
  };
  const records = await extractRecords('PNR 8412345678\nMob 9876543210', { apiKey: 'test-key', today: '2026-11-04', fetchImpl });

  assert.deepEqual(records, [RECORD]);
  assert.equal(sent.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(sent.headers.Authorization, 'Bearer test-key');
  assert.equal(sent.body.response_format.type, 'json_schema');
  assert.equal(sent.body.response_format.json_schema.strict, true);

  const item = sent.body.response_format.json_schema.schema.properties.records.items;
  assert.equal(item.additionalProperties, false);
  assert.deepEqual([...item.required].sort(), Object.keys(item.properties).sort());

  assert.match(sent.body.messages[0].content, /2026-11-04/);
  assert.ok(!sent.body.messages[1].content.includes('9876543210'));
});

test('several pasted messages are marked for Groq, and senders dropped', async () => {
  let content;
  const fetchImpl = async (url, options) => {
    content = JSON.parse(options.body).messages[1].content;
    return okResponse([]);
  };
  const text = '[04/11, 10:30] Ramesh Office: PNR 8412345671\nName Asha\n[04/11, 10:31] Ramesh Office: PNR 8412345672\nName Bina';
  await extractRecords(text, { apiKey: 'k', today: '2026-11-04', fetchImpl });
  assert.match(content, /=== MESSAGE 1 ===\nPNR 8412345671/);
  assert.match(content, /=== MESSAGE 2 ===\nPNR 8412345672/);
  assert.ok(!content.includes('Ramesh'));
});

test('one message is sent without markers, and the reply cap is raised', async () => {
  let body;
  const fetchImpl = async (url, options) => {
    body = JSON.parse(options.body);
    return okResponse([]);
  };
  await extractRecords('PNR 8412345671\nName Asha', { apiKey: 'k', today: '2026-11-04', fetchImpl });
  assert.equal(body.messages[1].content, 'PNR 8412345671\nName Asha');
  assert.ok(body.max_completion_tokens > 1024);
});

test('a failed Groq call throws with its status', async () => {
  const fetchImpl = async () => ({ ok: false, status: 429 });
  await assert.rejects(
    extractRecords('x', { apiKey: 'k', today: '2026-11-04', fetchImpl }),
    (error) => error instanceof GroqError && error.status === 429,
  );
});

test('asks for the steadiest reading', async () => {
  let body;
  const fetchImpl = async (url, options) => {
    body = JSON.parse(options.body);
    return okResponse([]);
  };
  await extractRecords('x', { apiKey: 'k', today: '2026-11-04', fetchImpl });
  assert.equal(body.temperature, 0);
});

// Replies in turn, and records which model each request asked for
const scripted = (replies) => {
  const models = [];
  const fetchImpl = async (url, options) => {
    models.push(JSON.parse(options.body).model);
    return replies.shift();
  };
  return { models, fetchImpl };
};
const refused = (status, retryAfter = 0) => ({
  ok: false,
  status,
  headers: new Headers(retryAfter ? { 'retry-after': String(retryAfter) } : {}),
});
const OPTIONS = { apiKey: 'k', today: '2026-11-04' };

test('uses the main model when it answers', async () => {
  const { models, fetchImpl } = scripted([okResponse([RECORD])]);
  assert.deepEqual(await extractWithBackup('x', { ...OPTIONS, fetchImpl }), [RECORD]);
  assert.deepEqual(models, ['openai/gpt-oss-120b']);
});

test('moves to the backup model when the main one has used its allowance', async () => {
  const { models, fetchImpl } = scripted([refused(429, 600), okResponse([RECORD])]);
  assert.deepEqual(await extractWithBackup('x', { ...OPTIONS, fetchImpl }), [RECORD]);
  assert.deepEqual(models, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
});

test('moves to the backup model when the main one is down', async () => {
  const { models, fetchImpl } = scripted([refused(500), okResponse([RECORD])]);
  assert.deepEqual(await extractWithBackup('x', { ...OPTIONS, fetchImpl }), [RECORD]);
  assert.deepEqual(models, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
});

test('tries a model once more when a reply broke the format', async () => {
  const { models, fetchImpl } = scripted([refused(429, 600), refused(400), okResponse([RECORD])]);
  assert.deepEqual(await extractWithBackup('x', { ...OPTIONS, fetchImpl }), [RECORD]);
  assert.deepEqual(models, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'openai/gpt-oss-20b']);
});

test('waits and retries when a model only needs a moment', async () => {
  const { models, fetchImpl } = scripted([refused(429, 600), refused(429, 1), okResponse([RECORD])]);
  assert.deepEqual(await extractWithBackup('x', { ...OPTIONS, fetchImpl }), [RECORD]);
  assert.deepEqual(models, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'openai/gpt-oss-20b']);
});

test('gives up without a long wait when both models are out', async () => {
  const { models, fetchImpl } = scripted([refused(429, 600), refused(429, 900)]);
  await assert.rejects(
    extractWithBackup('x', { ...OPTIONS, fetchImpl }),
    (error) => error instanceof GroqError && error.status === 429,
  );
  assert.equal(models.length, 2);
});

test('does not call the same model twice when it is also the backup', async () => {
  const { models, fetchImpl } = scripted([refused(500)]);
  await assert.rejects(extractWithBackup('x', { ...OPTIONS, model: 'openai/gpt-oss-20b', fetchImpl }));
  assert.deepEqual(models, ['openai/gpt-oss-20b']);
});

test('a timeout does not try the backup, the person is already waiting', async () => {
  const fetchImpl = async () => { throw new DOMException('timed out', 'TimeoutError'); };
  await assert.rejects(extractWithBackup('x', { ...OPTIONS, fetchImpl }), { name: 'TimeoutError' });
});

const call = async (req) => {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = JSON.parse(body); },
  };
  await handler({ method: 'POST', headers: { origin: 'https://app.test', host: 'app.test' }, ...req }, res);
  return res;
};

test('the route rejects bad requests', async () => {
  const saved = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'test-key';
  try {
    assert.equal((await call({ method: 'GET' })).statusCode, 405);
    assert.equal((await call({ headers: { origin: 'https://other.test', host: 'app.test' } })).statusCode, 403);
    assert.equal((await call({ headers: { host: 'app.test' } })).statusCode, 403, 'no Origin header');
    assert.equal((await call({ body: { text: '  ' } })).statusCode, 400);
    assert.equal((await call({ body: { text: 'x'.repeat(20001) } })).statusCode, 413);
  } finally {
    if (saved === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = saved;
  }
});

test('the route reports a missing key without calling Groq', async () => {
  const saved = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    const res = await call({ body: { text: 'PNR 8412345678' } });
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.error, 'not_configured');
  } finally {
    if (saved !== undefined) process.env.GROQ_API_KEY = saved;
  }
});
