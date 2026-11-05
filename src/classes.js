// Travel classes, and the different ways people write them in messages.

const CLASS_PATTERNS = {
  '1A': /\b(?:1a|1\s*ac|1st\s*ac|first\s*ac|ac\s*1(?:\s*tier)?|ac\s*first)\b/i,
  '2A': /\b(?:2a|2\s*ac|2nd\s*ac|second\s*ac|ac\s*2(?:\s*tier)?|2\s*tier)\b/i,
  '3A': /\b(?:3a|3\s*ac|3rd\s*ac|third\s*ac|ac\s*3(?:\s*tier)?|3\s*tier)\b/i,
  '3E': /\b(?:3e|3\s*ac\s*economy|ac\s*economy)\b/i,
  SL: /\b(?:sl|sleeper)\b/i,
  CC: /\b(?:cc|chair\s*car)\b/i,
  EC: /\b(?:ec|executive(?:\s*chair)?(?:\s*car)?)\b/i,
  '2S': /\b(?:2s|2nd\s*sitting|second\s*sitting)\b/i,
};

export const TRAVEL_CLASSES = ['1A', '2A', '3A', '3E', 'SL', 'CC', 'EC', '2S'];

// Finds the first class mentioned, so "2A, if not then 3A" reads as 2A
export const findClass = (text) => {
  let first = null;
  TRAVEL_CLASSES.forEach((code) => {
    const match = CLASS_PATTERNS[code].exec(text);
    if (match && (!first || match.index < first.index)) {
      first = { code, index: match.index, end: match.index + match[0].length };
    }
  });
  return first;
};

export const normalizeClass = (value) => findClass(value)?.code || '';

export const classInText = (code, text) => Boolean(CLASS_PATTERNS[code]?.test(text));

// The exports keep one "Class/No. of Berth" column, written like 3A-2
export const berthLabel = ({ travelClass, noOfBerth }) => [travelClass, noOfBerth].filter(Boolean).join('-');
