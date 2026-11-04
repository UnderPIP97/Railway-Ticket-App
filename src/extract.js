// Reads a message with the AI reader, falling back to the on-device rules if it
// is unavailable. Every result is checked against the original message.

import { parseBlock, splitMessages } from './parser.js';
import { checkRecord } from './verify.js';

const REQUEST_TIMEOUT_MS = 20000;
const FIELDS = ['train', 'date', 'name', 'pnr', 'noOfBerth', 'destination', 'requestFrom'];
const PRIORITIES = ['Important', 'Urgent', 'Normal'];

const cleanRecord = (raw) => ({
  ...Object.fromEntries(FIELDS.map((field) => [field, String(raw?.[field] ?? '').trim()])),
  priority: PRIORITIES.includes(raw?.priority) ? raw.priority : 'Important',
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

export const extractRecords = async (text) => {
  let source = 'ai';
  let raw;
  try {
    raw = await readWithAi(text);
  } catch {
    source = 'rules';
    raw = splitMessages(text).map(parseBlock);
  }

  const records = raw
    .map(cleanRecord)
    .filter(hasBookingDetail)
    .map((record) => ({ ...record, flags: checkRecord(record, text) }));

  return { records, source };
};
