import test from 'node:test';
import assert from 'node:assert/strict';
import { addByJourney, applyEdit, isListInJourneyOrder, moveInList, normalizeDate, normalizePriority, sortByJourney, sortListByJourney, toPickerDate, dashboardStats, filterRecords, groupByJourney, journeyTime, loadRecords, saveRecords, toSavedRecord } from '../src/history.js';

const TODAY = new Date(2026, 10, 4, 15, 30);

const record = (date, extra = {}) => ({
  train: '12137', date, name: 'Asha Rao', pnr: '8412345678', travelClass: '3A', noOfBerth: '2',
  destination: 'LTT-PRYJ', requestFrom: 'GM', priority: '', done: false, inList: true, id: Math.random(), ...extra,
});

const fakeStorage = (initial = {}) => {
  const store = { ...initial };
  return {
    getItem: (key) => store[key] ?? null,
    setItem: (key, value) => { store[key] = value; },
    store,
  };
};

test('saved records come back the same', () => {
  const storage = fakeStorage();
  const records = [record('05/11/2026')];
  assert.equal(saveRecords(records, storage), true);
  assert.deepEqual(loadRecords(storage), records);
});

test('nothing saved, or a damaged save, gives an empty list instead of a crash', () => {
  assert.deepEqual(loadRecords(fakeStorage()), []);
  assert.deepEqual(loadRecords(fakeStorage({ 'rail-babu-records-v1': '{not json' })), []);
  assert.deepEqual(loadRecords(fakeStorage({ 'rail-babu-records-v1': '{"a":1}' })), []);
});

test('reports when the device refuses to save', () => {
  const full = { setItem: () => { throw new Error('quota'); } };
  assert.equal(saveRecords([record('05/11/2026')], full), false);
});

test('a new record keeps confirmed details, and leaves warnings and lookup replies behind', () => {
  const saved = toSavedRecord({
    ...record('05/11/2026'),
    flags: { noOfBerth: 'Please check' },
    lookup: { state: 'done', status: 'CNF' },
    rowId: 3,
  }, TODAY);
  assert.equal(saved.pnr, '8412345678');
  assert.equal(saved.flags, undefined);
  assert.equal(saved.lookup, undefined);
  assert.equal(saved.rowId, undefined);
  assert.equal(saved.inList, true);
  assert.equal(saved.done, false);
  assert.equal(saved.exportedAt, null);
  assert.equal(saved.savedAt, TODAY.toISOString());
});

test('a date from the manual form is stored like every other date', () => {
  assert.equal(toSavedRecord(record('2026-11-30'), TODAY).date, '30/11/2026');
  assert.equal(toSavedRecord(record('30/11/2026'), TODAY).date, '30/11/2026');
});

test('two records saved in the same moment get different ids', () => {
  assert.notEqual(toSavedRecord(record('05/11/2026'), TODAY).id, toSavedRecord(record('05/11/2026'), TODAY).id);
});

test('journey dates are read only when they are real dates', () => {
  assert.equal(journeyTime({ date: '05/11/2026' }), new Date(2026, 10, 5).getTime());
  assert.equal(journeyTime({ date: '31/02/2026' }), null);
  assert.equal(journeyTime({ date: 'soon' }), null);
  assert.equal(journeyTime({}), null);
});

test('the numbers at the top count the right journeys', () => {
  const stats = dashboardStats([
    record('04/11/2026'),
    record('04/11/2026', { priority: 'Must' }),
    record('11/11/2026'),
    record('12/11/2026'),
    record('03/11/2026', { priority: 'Must' }),
    record('05/11/2026', { priority: 'Must', done: true }),
    record('', { priority: 'Must' }),
  ], TODAY);
  assert.equal(stats.today, 2);
  assert.equal(stats.nextWeek, 4, 'today, the 5th and the 11th, but not the 12th');
  assert.equal(stats.mustPending, 2, 'not one already gone, and not one done');
});

const SET = [
  record('03/11/2026', { name: 'Past Person' }),
  record('04/11/2026', { name: 'Today Person' }),
  record('09/11/2026', { name: 'Later Person', pnr: '2245678901', train: '18520', destination: 'LTT-RJY', done: true }),
  record('', { name: 'Undated Person' }),
];
const names = (list) => list.map(({ name }) => name);

test('filters by journey date, measured from the start of today', () => {
  assert.deepEqual(names(filterRecords(SET, { period: 'today' }, TODAY)), ['Today Person']);
  assert.deepEqual(names(filterRecords(SET, { period: 'past' }, TODAY)), ['Past Person']);
  assert.deepEqual(names(filterRecords(SET, { period: 'upcoming' }, TODAY)), ['Today Person', 'Later Person', 'Undated Person']);
  assert.equal(filterRecords(SET, { period: 'all' }, TODAY).length, 4);
});

test('can hide what is done', () => {
  assert.deepEqual(names(filterRecords(SET, { period: 'upcoming', pendingOnly: true }, TODAY)), ['Today Person', 'Undated Person']);
});

test('search finds PNR, name, train and route, in any case', () => {
  const find = (query) => names(filterRecords(SET, { query }, TODAY));
  assert.deepEqual(find('2245678901'), ['Later Person']);
  assert.deepEqual(find('LATER'), ['Later Person']);
  assert.deepEqual(find('18520'), ['Later Person']);
  assert.deepEqual(find('rjy'), ['Later Person']);
  assert.deepEqual(find('person later'), ['Later Person'], 'words in any order');
  assert.deepEqual(find('nobody'), []);
  assert.equal(find('   ').length, 4, 'blank search shows everything');
});

test('upcoming journeys read soonest first, with undated ones last', () => {
  const groups = groupByJourney(filterRecords(SET, { period: 'upcoming' }, TODAY), 'upcoming', TODAY);
  assert.deepEqual(groups.map(({ label }) => label), ['Today · Wed, 4 Nov', 'Mon, 9 Nov', 'No journey date']);
});

test('looking back reads newest first', () => {
  const groups = groupByJourney(SET, 'all', TODAY);
  assert.deepEqual(groups.map(({ label }) => label), ['Mon, 9 Nov', 'Today · Wed, 4 Nov', 'Tue, 3 Nov', 'No journey date']);
});

test('names tomorrow, and shows the year only when it differs', () => {
  const groups = groupByJourney([record('05/11/2026'), record('02/01/2027')], 'upcoming', TODAY);
  assert.deepEqual(groups.map(({ label }) => label), ['Tomorrow · Thu, 5 Nov', 'Sat, 2 Jan 2027']);
});

test('records on one day stay together', () => {
  const groups = groupByJourney([record('05/11/2026', { name: 'A' }), record('05/11/2026', { name: 'B' })], 'upcoming', TODAY);
  assert.equal(groups.length, 1);
  assert.deepEqual(names(groups[0].records), ['A', 'B']);
});

test('an edit changes the details and keeps the record itself', () => {
  const saved = { ...toSavedRecord(record('05/11/2026'), TODAY), done: true, inList: false, exportedAt: TODAY.toISOString() };
  const edited = applyEdit(saved, { ...saved, name: 'Fixed Name', noOfBerth: '3', flags: { name: 'Please check' }, lookup: { state: 'done' } });
  assert.equal(edited.name, 'Fixed Name');
  assert.equal(edited.noOfBerth, '3');
  assert.equal(edited.id, saved.id);
  assert.equal(edited.savedAt, saved.savedAt);
  assert.equal(edited.done, true);
  assert.equal(edited.inList, false);
  assert.equal(edited.flags, undefined);
  assert.equal(edited.lookup, undefined);
});

test('an edited record stops saying Exported', () => {
  const saved = { ...toSavedRecord(record('05/11/2026'), TODAY), exportedAt: TODAY.toISOString() };
  assert.equal(applyEdit(saved, saved).exportedAt, null);
});

test('an edited date is tidied like any other', () => {
  const saved = toSavedRecord(record('05/11/2026'), TODAY);
  assert.equal(applyEdit(saved, { ...saved, date: '2026-12-01' }).date, '01/12/2026');
});

test('old priorities become Must or nothing', () => {
  assert.equal(normalizePriority('Urgent'), 'Must');
  assert.equal(normalizePriority('Important'), 'Must');
  assert.equal(normalizePriority('Must'), 'Must');
  assert.equal(normalizePriority('Normal'), '');
  assert.equal(normalizePriority(''), '');
  assert.equal(normalizePriority(undefined), '');
});

test('records saved with the old priorities are converted when loaded', () => {
  const storage = fakeStorage();
  saveRecords([record('05/11/2026', { priority: 'Urgent' }), record('05/11/2026', { priority: 'Important' }), record('05/11/2026', { priority: 'Normal' })], storage);
  assert.deepEqual(loadRecords(storage).map(({ priority }) => priority), ['Must', 'Must', '']);
});

test('dates convert both ways for the manual date picker', () => {
  assert.equal(toPickerDate('05/11/2026'), '2026-11-05');
  assert.equal(normalizeDate('2026-11-05'), '05/11/2026');
  assert.equal(toPickerDate(''), '');
  assert.equal(normalizeDate(toPickerDate('30/11/2026')), '30/11/2026');
});


test('records sort by journey date, earliest first, undated last, ties kept in order', () => {
  const list = [
    record('09/12/2026', { name: 'C' }),
    record('', { name: 'Undated' }),
    record('05/12/2026', { name: 'A' }),
    record('09/12/2026', { name: 'D' }),
    record('07/12/2026', { name: 'B' }),
  ];
  assert.deepEqual(names(sortByJourney(list)), ['A', 'B', 'C', 'D', 'Undated']);
});

test('sorting the working list leaves dashboard-only records where they were', () => {
  const list = [
    record('09/12/2026', { name: 'C' }),
    record('01/12/2026', { name: 'Old', inList: false }),
    record('05/12/2026', { name: 'A' }),
  ];
  assert.equal(isListInJourneyOrder(list), false);
  const sorted = sortListByJourney(list);
  assert.deepEqual(names(sorted), ['A', 'Old', 'C']);
  assert.equal(isListInJourneyOrder(sorted), true);
});

test('a new record joins the list at its date, and an undated one at the end', () => {
  const list = [record('05/12/2026', { name: 'A' }), record('09/12/2026', { name: 'C' })];
  const added = addByJourney(list, [record('07/12/2026', { name: 'B' }), record('01/12/2026', { name: 'First' }), record('', { name: 'Undated' })]);
  assert.deepEqual(names(added), ['First', 'A', 'B', 'C', 'Undated']);
});

test('a record moves up or down the list past dashboard-only records, and stops at the ends', () => {
  const a = record('05/12/2026', { name: 'A' });
  const old = record('01/12/2026', { name: 'Old', inList: false });
  const b = record('07/12/2026', { name: 'B' });
  const list = [a, old, b];
  assert.deepEqual(names(moveInList(list, b.id, -1)), ['B', 'Old', 'A']);
  assert.deepEqual(names(moveInList(list, a.id, 1)), ['B', 'Old', 'A']);
  assert.equal(moveInList(list, a.id, -1), list);
  assert.equal(moveInList(list, b.id, 1), list);
});
