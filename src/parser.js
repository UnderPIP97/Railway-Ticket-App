// Reads booking details out of WhatsApp-style messages. This is the on-device
// fallback for when the AI reader is unavailable, and it powers the live chips.

import { findClass } from './classes.js';

// A date with no year means its next occurrence. Dates up to a month old stay in
// this year, since those are more likely late entries than bookings 11 months out.
export const inferYear = (day, month, today = new Date()) => {
  const candidate = new Date(today.getFullYear(), month - 1, day);
  const cutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
  return candidate < cutoff ? today.getFullYear() + 1 : today.getFullYear();
};

export const parseBlock = (block) => {
  // PNR - improved to handle various formats and separators
  const pnrMatch = block.match(/(?:p\.?\s*n\.?\s*r\.?|ticket\s*no\.?)(?:\s*(?:no|number)\.?)?[:\s.=–\-—]*(\d(?:[ -]?\d){9,11})(?!\d)/i);
  const pnr = pnrMatch ? pnrMatch[1].replace(/\D/g, '') : '';

  // Train - improved to handle various formats and separators
  const trainMatch = block.match(/(?:TRN|Trn|Train)(?:\s+(?:no|number|Number|NO))?[:\s.–\-—]*(\d{4,5})/i);
  const train = trainMatch ? trainMatch[1] : '';

  // Date - convert various formats to DD/MM/YYYY
  let date = '';
  const dateMatch = block.match(/(?:DOJ|Dt|Date|Journey\s+Dt|Date\s+of\s+Journey)[:\s.–\-—]*(\d{1,2})[-\/.] *(\d{1,2})(?:[-\/.] *(\d{2,4})?)?/i);
  if (dateMatch) {
    const day = dateMatch[1].padStart(2, '0');
    const month = dateMatch[2].padStart(2, '0');
    let year = dateMatch[3];
    if (!year) year = String(inferYear(Number(day), Number(month)));
    else if (year.length === 2) year = '20' + year;
    date = `${day}/${month}/${year}`;
  }

  // Name - improved to handle more formats including mixed case
  let name = '';
  // "Train Name" is not a passenger, and a waitlist status after the name is not part of it
  const nameMatch = block.match(/(?<!train\s*)\b(?:(?:Pax\s+)?Name(?:\s+of\s+(?:Passenger|Pessenger|Psgr))?|Passenger|P\s*1\b)[:\s.–\-—]*(?:\d+\.\s*)?([A-Za-z\s+\d]+?)(?:\s*[\n,]|\s+[-–—]\s|\s+(?:WL|RAC|RLWL|GNWL|PQWL|CNF)\b|Mobile|Mob|\d{10}|Class|Regards|$)/i);
  if (nameMatch) {
    name = nameMatch[1].trim();
  } else {
    // Look for a line with name pattern
    const keywords = /^(PNR|TRN|DOJ|CLASS|BERTH|FROM|FRM|DP|MOBILE|MOB|GM|GMEQ|EQ|SECRETARY|PUNE|CSTM|LTT|NDLS|HWH|DBG|TO|REGARDS|GOOD|AFTERNOON|EVENING|MORNING|REQUEST|KINDLY|NEEDFUL|PLEASE|MA'AM|MADAM|SIR|DEAR)/i;
    const lines = block.split(/\n/);
    for (const line of lines) {
      const l = line.trim();
      // Match: "AMIT VERMA" or "Sharad sharma" or "PRAMEELA RANI+1"
      // Keep the +N suffix as part of the name
      if (/^[A-Z][A-Za-z\s]+(\+\d+)?$/.test(l) && l.replace(/\+\d+/, '').trim().length > 3 && l.length < 35 && !keywords.test(l)) {
        name = l;
        break;
      }
    }
  }
  // Remove +1, +2, +3 suffix from name
  name = name.replace(/\+\d+$/, '').trim();

  // Class, then the berth count: "Berth - 01", "2 seats", "3AC 2", or "NAME+2" meaning 3
  const classFound = findClass(block);
  const travelClass = classFound?.code || '';
  const countAfterClass = classFound && block.slice(classFound.end).match(/^[ \-–/]*0*(\d{1,2})\b(?![/.-]\d)/);
  const countStated = block.match(/berths?\s*[:\-–—]\s*0*(\d{1,2})\b/i)
    || block.match(/\b0*(\d{1,2})\s*(?:berths?|seats?)\b/i)
    || countAfterClass;
  const companions = block.match(/[A-Za-z.]\s*\+\s*0?([1-9])\b/);

  let noOfBerth = '';
  if (countStated) noOfBerth = countStated[1];
  else if (companions) noOfBerth = String(Number(companions[1]) + 1);
  else if (travelClass) noOfBerth = '1';

  // Destination - improved to handle "From – LTT/ KYN To : PRYJ" format
  let destination = '';
  // A code in brackets beats the name beside it: "Thane (TNA)\nTo Nandgaon\n(NGN)"
  const bracketed = block.match(/\(([A-Z]{2,5})\)\s*to\s+[A-Za-z ]*\s*\(([A-Z]{2,5})\)/i)
    || block.match(/(?:From|Frm)[^\n]*?\(([A-Z]{2,5})\)\s*to\s+([A-Z]+)/i);
  // Try format: "From – LTT/ KYN To : PRYJ"
  const destMatch1 = block.match(/(?:From|Frm)[:\s.=–\-—]*([A-Z\/\s]+?)\s*\bTo\b[:\s:–\-—]*([A-Z]+)/i);
  if (bracketed) {
    destination = `${bracketed[1]}-${bracketed[2]}`;
  } else if (destMatch1) {
    const from = destMatch1[1].trim().replace(/\s*\/\s*/g, '/').split(/[\s\/]/)[0]; // Take first station
    // A code stands alone. A station written in ordinary case may be two words, like Hazrat Nizamuddin
    const toLine = block.slice(destMatch1.index + destMatch1[0].length - destMatch1[2].length).split('\n')[0];
    const to = /^[A-Z]+$/.test(destMatch1[2]) ? destMatch1[2] : toLine.match(/^[A-Za-z ]+/)[0].trim();
    destination = `${from}-${to}`;
  } else {
    // Try format: "LTT-RJY" or "LTT - RJY", but not a label like "FROM - LOKMANYA"
    const destMatch2 = block.match(/\b(?!FROM|FRM|NAME|DATE|CLASS|TRAIN|BERTH)([A-Z]{3,5})\s*[-–\-—]\s*([A-Z]{3,5})\b/);
    if (destMatch2) {
      destination = `${destMatch2[1]}-${destMatch2[2]}`;
    }
  }

  // Request From - extract the authority name
  let requestFrom = '';
  const requestMatch = block.match(/\b(GM|Secretary\s*CR|Secretary|Chief\s*(?:Officer)?|Officer)\b/i);
  if (requestMatch) {
    const match = requestMatch[1].trim();
    if (/gm/i.test(match)) {
      requestFrom = 'GM';
    } else if (/secretary\s*cr/i.test(match)) {
      requestFrom = 'Secretary CR';
    } else if (/secretary/i.test(match)) {
      requestFrom = 'Secretary';
    } else if (/chief/i.test(match)) {
      requestFrom = 'Chief';
    } else if (/officer/i.test(match)) {
      requestFrom = 'Officer';
    }
  }

  // Priority
  let priority = '';
  if (/urgent|emergency|immediate/i.test(block)) priority = 'Urgent';
  else if (/\b(important|imp)\b/i.test(block)) priority = 'Important';
  else if (/\bnormal\b/i.test(block)) priority = 'Normal';

  return { train, date, name, pnr, travelClass, noOfBerth, destination, requestFrom, priority };
};

const PNR_LABEL = /\b(?:p\.?\s*n\.?\s*r|ticket\s*no)\b/i;
const GREETING = /^\s*(?:r\/?\s*sir|respected|dear\b|sir\b|request\s+for\b|good (?:morning|afternoon|evening))/i;
const SIGN_OFF = /^\s*(?:regards|thanks|thank you)\b/i;
// Fields a message normally states once. Train is left out: many give both a name and a number.
const FIELD_LABELS = [/^\s*name\b/i, /^\s*(?:doj|date)\b/i, /^\s*class\b/i, /^\s*from\b/i];

// Finds where the message after a PNR line begins, using the best clue available
const findCut = (lines, start, previousPnr, nextPnr) => {
  for (let i = nextPnr; i > previousPnr; i -= 1) {
    if (GREETING.test(lines[i])) return i;
  }
  // A field label appearing a second time means a new message has begun
  const seen = lines.slice(start, previousPnr + 1);
  for (let i = previousPnr + 1; i < nextPnr; i += 1) {
    const label = FIELD_LABELS.find((pattern) => pattern.test(lines[i]));
    if (label && seen.some((line) => label.test(line))) return i;
    seen.push(lines[i]);
  }
  // Otherwise the gap or sign-off nearest the next PNR: a blank line can also sit inside a message
  for (let i = nextPnr - 1; i > previousPnr; i -= 1) {
    if (!lines[i].trim() || SIGN_OFF.test(lines[i])) return i + 1;
  }
  return nextPnr;
};

// Pasted messages often have no marker between them, but each one has its own PNR
const splitOnPnrs = (block) => {
  const lines = block.split('\n');
  const pnrLines = lines.flatMap((line, index) => (PNR_LABEL.test(line) ? [index] : []));
  if (pnrLines.length < 2) return [block];

  const parts = [];
  let start = 0;
  pnrLines.slice(1).forEach((nextPnr, index) => {
    const cut = findCut(lines, start, pnrLines[index], nextPnr);
    parts.push(lines.slice(start, cut).join('\n').trim());
    start = cut;
  });
  parts.push(lines.slice(start).join('\n').trim());
  return parts.filter(Boolean);
};

// A piece with no PNR, like a greeting or a sign-off, belongs to a neighbouring message
const mergeFragments = (blocks) => {
  if (!blocks.some((block) => PNR_LABEL.test(block))) return blocks;

  const merged = [];
  let pending = '';
  blocks.forEach((block) => {
    if (PNR_LABEL.test(block)) {
      merged.push(pending ? `${pending}\n${block}` : block);
      pending = '';
    } else {
      pending = pending ? `${pending}\n${block}` : block;
    }
  });
  if (pending) merged[merged.length - 1] += `\n${pending}`;
  return merged;
};

// A WhatsApp timestamp and sender, however the phone writes them:
// [04/11, 10:30] Asha:   [11:03 pm, 4/11/2026] Asha:   4/11/2026, 11:03 pm - Asha:
const BRACKET_STAMP = String.raw`\[[^\]\n]*\d{1,2}:\d{2}[^\]\n]*\](?!\s*(?:pnr|trn|train|name|doj)\b)\s*[^\n:]*:`;
const EXPORT_STAMP = String.raw`(?:^|\n)\s*\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[ap]m)?\s*-\s*[^\n:]*:`;
const NUMBERED = String.raw`\d+\.\s+(?=PNR|Trn|TRN|Train|Name|DOJ)`;
const MESSAGE_BREAK = new RegExp(`${BRACKET_STAMP}|${EXPORT_STAMP}|---+|${NUMBERED}`, 'i');

// A blank line is not a break by itself, because many messages put one between every field.
// Where there is no clear marker, each message is told apart by its own PNR.
export const splitMessages = (text) => {
  const messageBlocks = text
    .split(MESSAGE_BREAK)
    .map(b => b.trim())
    .filter(b => b.length > 5);
  return mergeFragments(messageBlocks.flatMap(splitOnPnrs));
};

export const parseMessages = (text) => splitMessages(text).map(parseBlock).filter(r => r.pnr && r.train);
