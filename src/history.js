// Saved records: keeping them on this device, and sorting them out for the dashboard.
// They stay on the device because the site has no login, so a shared database would
// let anyone with the link read passengers' details.

import { formatMobile } from './mobile.js';

const STORAGE_KEY = 'rail-babu-records-v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const SEARCH_FIELDS = ['pnr', 'name', 'train', 'destination', 'requestFrom', 'mobile'];
const KEPT_FIELDS = ['train', 'date', 'name', 'mobile', 'pnr', 'travelClass', 'noOfBerth', 'destination', 'requestFrom', 'requestInitial', 'priority'];

// A ticket is either a Must or nothing. Records saved earlier may say Urgent, Important or Normal.
export const normalizePriority = (priority) => (['Must', 'Urgent', 'Important'].includes(priority) ? 'Must' : '');

export const loadRecords = (storage = window.localStorage) => {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved.map((record) => ({
      ...record,
      priority: normalizePriority(record.priority),
      ...(record.mobile ? { mobile: formatMobile(record.mobile) } : {}),
    })) : [];
  } catch {
    return [];
  }
};

export const saveRecords = (records, storage = window.localStorage) => {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
};

export const isRecordsKey = (key) => key === STORAGE_KEY;

// The date picker on the manual form gives 2026-11-30, while messages read as 30/11/2026
export const normalizeDate = (date = '') => {
  const iso = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : date;
};

// The other way round, for showing a date in that picker
export const toPickerDate = (date = '') => {
  const parts = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return parts ? `${parts[3]}-${parts[2]}-${parts[1]}` : date;
};

// Only the details someone confirmed are kept. Warnings and PNR lookup replies stay behind.
export const toSavedRecord = (draft, now = new Date()) => ({
  ...Object.fromEntries(KEPT_FIELDS.map((field) => [field, draft[field] ?? ''])),
  date: normalizeDate(draft.date),
  mobile: formatMobile(draft.mobile),
  priority: normalizePriority(draft.priority),
  id: now.getTime() + Math.random(),
  savedAt: now.toISOString(),
  inList: true,
  done: false,
  exportedAt: null,
});

// Keeps the record's place and history. An edited record no longer matches what was
// exported, so it stops saying Exported until it is exported again.
export const applyEdit = (record, draft) => ({
  ...record,
  ...Object.fromEntries(KEPT_FIELDS.map((field) => [field, draft[field] ?? ''])),
  date: normalizeDate(draft.date),
  mobile: formatMobile(draft.mobile),
  priority: normalizePriority(draft.priority),
  exportedAt: null,
});

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export const journeyTime = ({ date }) => {
  const match = String(date ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getMonth() === month - 1 ? parsed.getTime() : null;
};

// Earliest journey first, as the exported letter should read. A record without a readable
// date goes last, and records on the same day keep the order they were in.
export const sortByJourney = (records) => records
  .map((record, index) => ({ record, index, time: journeyTime(record) ?? Infinity }))
  .sort((a, b) => (a.time - b.time) || (a.index - b.index))
  .map(({ record }) => record);

// Where the working list's records sit in the full saved array
const listSlots = (records) => records.flatMap((record, index) => (record.inList ? [index] : []));

export const isListInJourneyOrder = (records) => {
  const list = records.filter((record) => record.inList);
  return sortByJourney(list).every((record, index) => record === list[index]);
};

// Puts the working list in date order. Records only on the dashboard keep their places.
export const sortListByJourney = (records) => {
  const slots = listSlots(records);
  const sorted = sortByJourney(slots.map((slot) => records[slot]));
  const next = [...records];
  slots.forEach((slot, index) => { next[slot] = sorted[index]; });
  return next;
};

// New records join the working list at their journey date rather than at the end
export const addByJourney = (records, added) => added.reduce((list, record) => {
  const time = journeyTime(record);
  const at = time === null ? -1 : list.findIndex((other) => other.inList && (journeyTime(other) ?? Infinity) > time);
  return at < 0 ? [...list, record] : [...list.slice(0, at), record, ...list.slice(at)];
}, records);

// Moves a record one place up (-1) or down (1) the working list
export const moveInList = (records, id, step) => {
  const slots = listSlots(records);
  const from = slots.findIndex((slot) => records[slot].id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= slots.length) return records;
  const next = [...records];
  next[slots[from]] = records[slots[to]];
  next[slots[to]] = records[slots[from]];
  return next;
};

export const dashboardStats = (records, today = new Date()) => {
  const start = startOfDay(today);
  const inNextWeek = (time) => time !== null && time >= start && time <= start + 7 * DAY_MS;
  return {
    today: records.filter((record) => journeyTime(record) === start).length,
    nextWeek: records.filter((record) => inNextWeek(journeyTime(record))).length,
    mustPending: records.filter((record) => {
      const time = journeyTime(record);
      return record.priority === 'Must' && !record.done && (time === null || time >= start);
    }).length,
  };
};

const PERIODS = {
  upcoming: (time, start) => time === null || time >= start,
  today: (time, start) => time === start,
  past: (time, start) => time !== null && time < start,
  all: () => true,
};

export const filterRecords = (records, { query = '', period = 'all', pendingOnly = false }, today = new Date()) => {
  const start = startOfDay(today);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return records.filter((record) => {
    if (!PERIODS[period](journeyTime(record), start)) return false;
    if (pendingOnly && record.done) return false;
    const searchable = SEARCH_FIELDS.map((field) => record[field] ?? '').join(' ').toLowerCase();
    return words.every((word) => searchable.includes(word));
  });
};

// Written out by hand, because browsers don't all punctuate dates the same way
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayLabel = (time, start, today) => {
  const date = new Date(time);
  const year = date.getFullYear() === today.getFullYear() ? '' : ` ${date.getFullYear()}`;
  const formatted = `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}${year}`;
  if (time === start) return `Today · ${formatted}`;
  if (time === start + DAY_MS) return `Tomorrow · ${formatted}`;
  return formatted;
};

// Upcoming journeys read soonest first. Anything looking back reads newest first.
export const groupByJourney = (records, period = 'upcoming', today = new Date()) => {
  const start = startOfDay(today);
  const groups = new Map();
  records.forEach((record) => {
    const time = journeyTime(record);
    if (!groups.has(time)) groups.set(time, []);
    groups.get(time).push(record);
  });
  const direction = period === 'upcoming' || period === 'today' ? 1 : -1;
  return [...groups.entries()]
    .sort(([a], [b]) => {
      if (a === null) return 1;
      if (b === null) return -1;
      return (a - b) * direction;
    })
    .map(([time, grouped]) => ({
      key: String(time),
      label: time === null ? 'No journey date' : dayLabel(time, start, today),
      records: grouped,
    }));
};
