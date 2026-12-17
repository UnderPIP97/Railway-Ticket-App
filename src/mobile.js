// Finds passengers' mobile numbers in a message. This runs on the device, because the server
// removes phone numbers before a message goes to the AI reader.

import { splitMessages } from './parser.js';

// Any country code in front, like +91, (+91), 0091 or 91, is read past and not kept
const NUMBER = String.raw`(?:\(?(?:\+|00)?91\)?[ -]*|0)?\d(?:[ -]?\d){9}(?!\d)`;
const LABEL = String.raw`\b(?:mob(?:ile)?|mo\s*no|ph(?:one)?|tel(?:ephone)?|cell|call|contact|whats\s?app)\b\)?\.?\s*(?:no\.?|number)?\s*[:.\-–—]*\s*`;
// A second number may follow a slash or comma, or sit indented on the next line
const ANOTHER = String.raw`(?:(?:[ \t]*[/,&][ \t]*|\n[ \t]+)${NUMBER})*`;

export const labelledNumbers = () => new RegExp(`(${LABEL})(${NUMBER}${ANOTHER})`, 'gi');

const PNR = /(?:p\.?\s*n\.?\s*r\.?|ticket\s*no\.?)(?:\s*(?:no|number)\.?)?[:\s.=–\-—]*(\d(?:[ -]?\d){9})(?!\d)/gi;

const digits = (value) => value.replace(/\D/g, '');
const unique = (list) => [...new Set(list)];

// The last ten digits, if they can be an Indian mobile. Landlines don't start with 6 to 9.
const toMobile = (value) => {
  const number = digits(value).slice(-10);
  return /^[6-9]\d{9}$/.test(number) ? number : null;
};

// Written as +91-9876543210 everywhere, so it can't be mistaken for a PNR. Text that isn't a
// mobile number is left as typed.
export const formatMobile = (value) => String(value ?? '').trim()
  .replace(new RegExp(String.raw`(?<!\d)${NUMBER}`, 'g'), (match) => (toMobile(match) ? `+91-${toMobile(match)}` : match));

// A labelled number is certain. Without a label, a ten-digit number that isn't a PNR is only likely.
export const findMobiles = (text, pnrs = []) => {
  const known = new Set([...pnrs, ...[...text.matchAll(PNR)].map((match) => digits(match[1]))]);
  const read = (source, pattern, group) => unique([...source.matchAll(pattern)]
    .flatMap((match) => match[group].match(new RegExp(NUMBER, 'g')) ?? [])
    .map(toMobile)
    .filter((number) => number && !known.has(number)));

  const labelled = read(text, labelledNumbers(), 2);
  if (labelled.length) return { numbers: labelled, sure: true };
  return { numbers: read(text, new RegExp(String.raw`(?<![\d+])(${NUMBER}|\+91[ -]*\d{5}[ -]*\d{5}(?!\d))`, 'g'), 1), sure: false };
};

// Gives each record the mobile number from its own message, matched by PNR
export const addMobiles = (records, text) => {
  const messages = splitMessages(text);
  const pnrs = records.map(({ pnr }) => pnr).filter(Boolean);
  const messageOf = ({ pnr }) => messages.find((message) => pnr && digits(message).includes(pnr))
    ?? (records.length === 1 ? text : null);

  return records.map((record) => {
    const message = messageOf(record);
    const { numbers, sure } = message ? findMobiles(message, pnrs) : { numbers: [], sure: true };
    if (numbers.length === 0) return { ...record, mobile: '' };
    // Several tickets and several numbers in one message can't be paired with certainty
    const mixed = numbers.length > 1 && records.filter((other) => messageOf(other) === message).length > 1;
    const flags = sure && !mixed ? record.flags : { ...record.flags, mobile: 'Please check' };
    return { ...record, mobile: formatMobile(numbers.join(' / ')), flags };
  });
};
