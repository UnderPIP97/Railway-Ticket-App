// Scores the parsers on the test messages, field by field.
//   npm run eval:parser                   rules only, free and offline
//   npm run eval:parser -- --groq         also runs Groq, using one request per message
//   add --synthetic to leave out real messages, add --misses to list every wrong field,
//   add --only=word to run just the messages whose title matches
// Real messages go in test/real-messages.local.js, which git ignores:
//   export const CASES = [{ title, text, expected: [{ train, date, ... }] }];

import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CASES, scoreCase, TODAY } from '../test/cases.js';
import { parseBlock, splitMessages } from '../src/parser.js';
import { extractRecords } from '../api/_groq.js';

const useGroq = process.argv.includes('--groq');
const showMisses = process.argv.includes('--misses');
const PAUSE_MS = 14000; // the free plan allows about 5 messages a minute
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const localCases = async () => {
  const file = new URL('../test/real-messages.local.js', import.meta.url);
  if (!existsSync(file)) return [];
  return (await import(pathToFileURL(file.pathname.replace(/^\/([A-Za-z]:)/, '$1')).href)).CASES;
};

const readKey = () => {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY;
  const file = new URL('../.env.local', import.meta.url);
  if (!existsSync(file)) return '';
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find((row) => row.startsWith('GROQ_API_KEY='));
  return line ? line.slice('GROQ_API_KEY='.length).trim() : '';
};

const rulesReader = async (text) => splitMessages(text).map(parseBlock).filter((record) => record.pnr || record.train);

const run = async (name, cases, reader) => {
  const totals = {};
  let countsOk = 0;
  let casesPerfect = 0;
  let failures = 0;
  const misses = [];

  for (const testCase of cases) {
    let actual = null;
    for (let attempt = 0; attempt < 3 && actual === null; attempt += 1) {
      try {
        actual = await reader(testCase.text);
      } catch (error) {
        if (error.status !== 429) {
          misses.push(`${testCase.title}: reader failed (${error.status || error.name})`);
          break;
        }
        await wait((error.retryAfter || 30) * 1000 + 1000);
      }
    }
    if (actual === null) {
      failures += 1;
      misses.push(`${testCase.title}: no answer, left out of the score`);
      continue;
    }
    const { results, countOk } = scoreCase(testCase.expected, actual);
    if (countOk) countsOk += 1;
    if (countOk && results.every((result) => result.ok)) casesPerfect += 1;
    results.forEach(({ field, want, got, ok }) => {
      totals[field] = totals[field] || { ok: 0, all: 0 };
      totals[field].all += 1;
      if (ok) totals[field].ok += 1;
      else misses.push(`${testCase.title}: ${field} wanted "${want}", got "${got}"`);
    });
    if (reader !== rulesReader) await wait(PAUSE_MS);
  }

  const correct = Object.values(totals).reduce((sum, total) => sum + total.ok, 0);
  const all = Object.values(totals).reduce((sum, total) => sum + total.all, 0);
  console.log(`\n${name}`);
  console.log(`  Fields correct:      ${correct}/${all} (${Math.round((correct / all) * 100)}%)`);
  console.log(`  Messages all correct: ${casesPerfect}/${cases.length}`);
  console.log(`  Right record count:   ${countsOk}/${cases.length}`);
  console.log(`  No answer:            ${failures}`);
  Object.entries(totals).forEach(([field, total]) => {
    console.log(`    ${field.padEnd(12)} ${total.ok}/${total.all}`);
  });
  if (showMisses) misses.forEach((miss) => console.log(`    miss: ${miss}`));
};

const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
const only = onlyArg ? new RegExp(onlyArg.slice('--only='.length), 'i') : null;
const cases = (process.argv.includes('--synthetic') ? CASES : [...CASES, ...(await localCases())])
  .filter(({ title }) => !only || only.test(title));
console.log(`${cases.length} test messages`);

await run('Rules', cases, rulesReader);

if (useGroq) {
  const apiKey = readKey();
  if (!apiKey) {
    console.log('\nGroq skipped: add GROQ_API_KEY to .env.local first.');
  } else {
    const today = `${TODAY.getFullYear()}-${String(TODAY.getMonth() + 1).padStart(2, '0')}-${String(TODAY.getDate()).padStart(2, '0')}`;
    const reasoningEffort = process.env.GROQ_REASONING || undefined;
    await run(`Groq (reasoning: ${reasoningEffort || 'default'})`, cases, (text) => extractRecords(text, {
      apiKey,
      today,
      model: process.env.GROQ_MODEL || undefined,
      reasoningEffort,
    }));
  }
}
