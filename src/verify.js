// Checks extracted values against the original message. Anything doubtful gets a
// short note, which the review screen shows on that field.

const compact = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const CLASS_NAMES = {
  '1A': ['1a', '1ac', 'firstac', '1stac'],
  '2A': ['2a', '2ac', '2tier', 'secondac', '2ndac'],
  '3A': ['3a', '3ac', '3tier', 'thirdac', '3rdac'],
  SL: ['sl', 'sleeper'],
  CC: ['cc', 'chaircar'],
  EC: ['ec', 'executive'],
  '2S': ['2s', 'secondsitting', '2ndsitting'],
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const wordsInMessage = (value, text) => value
  .toLowerCase()
  .split(/[^a-z0-9]+/)
  .filter(Boolean)
  .every((word) => text.toLowerCase().includes(word));

const checkDate = (value, text, today) => {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return 'Should be DD/MM/YYYY';

  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return 'Not a valid date';

  const numeric = new RegExp(`(^|\\D)0?${day}\\s*[-/.\\s]\\s*0?${month}(\\D|$)`).test(text);
  const named = new RegExp(`(^|\\D)0?${day}(st|nd|rd|th)?\\s*(of\\s*)?${MONTHS[month - 1]}`, 'i').test(text);
  if (!numeric && !named) return 'Not in message';

  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return date < startOfToday ? 'Date has passed' : null;
};

const CHECKS = {
  pnr: (value, text) => {
    if (!/^\d{10}$/.test(value)) return 'Should be 10 digits';
    return text.replace(/\D/g, '').includes(value) ? null : 'Not in message';
  },
  train: (value, text) => {
    if (!/^\d{4,5}$/.test(value)) return 'Should be 4 or 5 digits';
    return text.replace(/\D/g, '').includes(value) ? null : 'Not in message';
  },
  date: checkDate,
  name: (value, text) => (wordsInMessage(value, text) ? null : 'Not in message'),
  noOfBerth: (value, text) => {
    const match = value.match(/^([A-Za-z0-9]{1,4})-(\d{1,2})$/);
    if (!match) return 'Should be like 3A-2';
    const source = compact(text);
    const code = match[1].toUpperCase();
    return (CLASS_NAMES[code] || [compact(code)]).some((name) => source.includes(name)) ? null : 'Not in message';
  },
  destination: (value, text) => {
    const stations = value.split('-').map((station) => station.trim()).filter(Boolean);
    if (stations.length !== 2) return 'Should be like LTT-RJY';
    const source = compact(text);
    return stations.every((station) => source.includes(compact(station))) ? null : 'Not in message';
  },
  requestFrom: (value, text) => (wordsInMessage(value, text) ? null : 'Not in message'),
};

export const checkRecord = (record, text, today = new Date()) => {
  const flags = {};
  Object.entries(CHECKS).forEach(([field, check]) => {
    if (!record[field]) return;
    const note = check(record[field], text, today);
    if (note) flags[field] = note;
  });
  return flags;
};
