// Reads a message with the AI reader, falling back to the on-device rules if it
// is unavailable. Every result is checked against the original message.

import { normalizeClass } from './classes.js';
import { normalizePriority } from './history.js';
import { addMobiles } from './mobile.js';
import { parseBlock, splitMessages } from './parser.js';
import { checkRecord } from './verify.js';

const REQUEST_TIMEOUT_MS = 20000;
const FIELDS = ['train', 'date', 'name', 'pnr', 'noOfBerth', 'destination', 'requestFrom'];
const MISSED_NOTE = 'AI missed this, please check';
const GAP_FILL_FIELDS = ['pnr', 'train', 'date', 'travelClass', 'noOfBerth', 'destination'];

const cleanRecord = (raw) => ({
  ...Object.fromEntries(FIELDS.map((field) => [field, String(raw?.[field] ?? '').trim()])),
  destination: String(raw?.destination ?? '').trim().replace(/\s+to\s+/i, '-'),
  travelClass: normalizeClass(String(raw?.travelClass ?? '')),
  priority: normalizePriority(raw?.priority),
});

const hasBookingDetail = (record) => record.pnr || record.train;

const localDateIso = (date) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const readWithAi = async (text) => {
  const response = await fetch('/api/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({ text, today: localDateIso(new Date()) }),
  });
  if (!response.ok) throw new Error(`AI reader returned ${response.status}`);
  const { records } = await response.json();
  return records;
};

// If the AI left a field blank and the rules found it, use the rules' value and
// ask for a check. Matches on PNR, or when there is only one request either way.
const fillGaps = (records, text) => {
  const ruleRecords = splitMessages(text).map((message) => ({ ...parseBlock(message), message }));
  return records.map((record) => {
    const match = ruleRecords.find((rule) => rule.pnr && rule.pnr === record.pnr)
      || (records.length === 1 && ruleRecords.length === 1 ? ruleRecords[0] : null);
    if (!match) return { record, filled: [] };
    const filled = GAP_FILL_FIELDS.filter((field) => !record[field] && match[field]);
    // The rules only say more than 1 when the message states a count or a +N, so a
    // different answer is worth a second look. A 1 from the rules may just be their default.
    const countDiffers = record.noOfBerth && match.noOfBerth !== '1' && match.noOfBerth
      && Number(record.noOfBerth) !== Number(match.noOfBerth);
    return {
      record: { ...record, ...Object.fromEntries(filled.map((field) => [field, match[field]])) },
      filled,
      suggestedCount: countDiffers ? match.noOfBerth : null,
      ownMessage: match.message,
    };
  });
};

// The AI can quietly leave requests out of a big paste, so any PNR it didn't return is added
// from the rules and marked. Request From is left blank, as the rules only guess at it.
const findMissed = (records, text) => {
  const seen = new Set(records.map(({ pnr }) => pnr));
  return splitMessages(text)
    .map((message) => ({ rule: parseBlock(message), message }))
    .filter(({ rule }) => {
      if (!/^\d{10}$/.test(rule.pnr) || seen.has(rule.pnr)) return false;
      seen.add(rule.pnr);
      return true;
    })
    .map(({ rule, message }) => {
      const record = { ...cleanRecord(rule), requestFrom: '' };
      return { ...record, flags: { ...checkRecord(record, message), pnr: MISSED_NOTE } };
    });
};

export const extractRecords = async (text) => {
  let source = 'ai';
  let raw;
  try {
    raw = await readWithAi(text);
  } catch {
    source = 'rules';
    raw = splitMessages(text).map(parseBlock);
  }

  const cleaned = raw.map(cleanRecord).filter(hasBookingDetail);
  const results = source === 'ai' ? fillGaps(cleaned, text) : cleaned.map((record) => ({ record, filled: [] }));

  // Each record is checked against its own message, so details that crossed over get flagged
  const records = results.map(({ record, filled, suggestedCount, ownMessage }) => ({
    ...record,
    flags: {
      ...Object.fromEntries(filled.map((field) => [field, 'Please check'])),
      ...(suggestedCount ? { noOfBerth: `Message suggests ${suggestedCount}` } : {}),
      ...checkRecord(record, ownMessage || text),
    },
  }));

  const missed = source === 'ai' ? findMissed(records, text) : [];
  return { records: addMobiles([...records, ...missed], text), source, missed: missed.length };
};
