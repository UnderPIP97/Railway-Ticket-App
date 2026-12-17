import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { extractRecords } from '../src/extract.js';

// The messages below carry real dates, so the clock is held before them
mock.timers.enable({ apis: ['Date'], now: new Date(2026, 10, 4) });

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const aiReplies = (records) => {
  globalThis.fetch = async () => new Response(JSON.stringify({ records }), { status: 200 });
};

const MESSAGE = 'PNR 6523419870\nTrain 12951\nDOJ 28/11/2026\nName Kavita Joshi +01\nClass 2A\nCSMT-NDLS\nCCM';
const FULL = {
  train: '12951', date: '28/11/2026', name: 'Kavita Joshi', pnr: '6523419870',
  travelClass: '2A', noOfBerth: '2', destination: 'CSMT-NDLS', requestFrom: 'CCM', priority: '',
};

test('a complete AI reply passes through with no flags', async () => {
  aiReplies([FULL]);
  const { records, source } = await extractRecords(MESSAGE);
  assert.equal(source, 'ai');
  assert.deepEqual(records[0].flags, {});
  assert.equal(records[0].noOfBerth, '2');
});

test('a blank the rules can fill is filled and marked for checking', async () => {
  aiReplies([{ ...FULL, noOfBerth: '' }]);
  const { records } = await extractRecords(MESSAGE);
  assert.equal(records[0].noOfBerth, '2');
  assert.equal(records[0].flags.noOfBerth, 'Please check');
});

test('Request From is never filled by the rules, it must be stated', async () => {
  aiReplies([{ ...FULL, requestFrom: '' }]);
  const { records } = await extractRecords('PNR 6523419870\nTrain 12951\nDOJ 28/11/2026\nGM sir');
  assert.equal(records[0].requestFrom, '');
});

test('the AI value is kept when it has one, even when flagged', async () => {
  aiReplies([{ ...FULL, noOfBerth: '5' }]);
  const { records } = await extractRecords(MESSAGE);
  assert.equal(records[0].noOfBerth, '5');
  assert.equal(records[0].flags.noOfBerth, 'Message suggests 2');
});

test('a detail carried over from a neighbouring message is flagged', async () => {
  aiReplies([
    { ...FULL, pnr: '6523419871', name: 'Asha', requestFrom: 'CCM' },
    { ...FULL, pnr: '6523419872', name: 'Bina', requestFrom: 'CCM' },
  ]);
  const text = 'R/Sir\nPNR 6523419871\nTrain 12951\nName Asha\nClass 2A\nRef CCM\n\nR/Sir\nPNR 6523419872\nTrain 12951\nName Bina\nClass 2A';
  const { records } = await extractRecords(text);
  assert.equal(records[0].flags.requestFrom, undefined, 'first really says CCM');
  assert.equal(records[1].flags.requestFrom, 'Not in message', 'second does not');
});

test('a berth count that disagrees with +N is flagged, not silently accepted', async () => {
  aiReplies([{ ...FULL, noOfBerth: '1' }]);
  const { records } = await extractRecords('PNR 6523419870\nTrain 12951\nName Kavita Joshi +03\nClass 2A');
  assert.equal(records[0].noOfBerth, '1');
  assert.equal(records[0].flags.noOfBerth, 'Message suggests 4');
});

test('a count the rules only defaulted to 1 does not raise a false alarm', async () => {
  aiReplies([{ ...FULL, noOfBerth: '3' }]);
  const { records } = await extractRecords('PNR 6523419870\nTrain 12951\nName Kavita Joshi, three passengers\nClass 2A');
  assert.equal(records[0].flags.noOfBerth, undefined);
});

test('in a paste of several, each record is checked against its own message', async () => {
  aiReplies([
    { ...FULL, pnr: '6523419871', noOfBerth: '1' },
    { ...FULL, pnr: '6523419872', noOfBerth: '4' },
  ]);
  const text = 'R/Sir\nPNR 6523419871\nTrain 12951\nName Asha\nClass 2A\n\nR/Sir\nPNR 6523419872\nTrain 12951\nName Bina +03\nClass 2A';
  const { records } = await extractRecords(text);
  assert.equal(records.length, 2);
  assert.equal(records[0].flags.noOfBerth, undefined, 'first really is 1');
  assert.equal(records[1].flags.noOfBerth, undefined, 'second really is 4');
});

test('falls back to the rules when the AI is unavailable, including on a rate limit', async () => {
  for (const status of [429, 502, 503]) {
    globalThis.fetch = async () => new Response('{}', { status });
    const { records, source } = await extractRecords(MESSAGE);
    assert.equal(source, 'rules', `status ${status}`);
    assert.equal(records[0].pnr, '6523419870');
  }
});

test('falls back to the rules when the network fails', async () => {
  globalThis.fetch = async () => { throw new TypeError('network down'); };
  const { source } = await extractRecords(MESSAGE);
  assert.equal(source, 'rules');
});

test('a route written with "to" reads the same as one with a dash', async () => {
  aiReplies([{ ...FULL, destination: 'Dadar To Madgaon' }]);
  const { records } = await extractRecords('PNR 6523419870\nTrain 12951\n(Dadar To Madgaon)\nName Kavita Joshi');
  assert.equal(records[0].destination, 'Dadar-Madgaon');
  assert.equal(records[0].flags.destination, undefined);
});

const THREE = 'R/Sir\nPNR 6523419871\nTrain 12951\nDOJ 28/11/2026\nName Asha\nClass 2A\nRef CCM\n\nR/Sir\nPNR 6523419872\nTrain 12952\nDOJ 29/11/2026\nName Bina\nClass 3A\nRef GM\n\nR/Sir\nPNR 6523419873\nTrain 12953\nDOJ 30/11/2026\nName Cara +01\nClass SL\nRef GM';

test('a request the AI left out is added from the rules and marked', async () => {
  aiReplies([{ ...FULL, pnr: '6523419871', train: '12951', name: 'Asha', requestFrom: 'CCM' }]);
  const { records, source, missed } = await extractRecords(THREE);
  assert.equal(source, 'ai');
  assert.equal(missed, 2);
  assert.deepEqual(records.map(({ pnr }) => pnr), ['6523419871', '6523419872', '6523419873']);
  assert.equal(records[1].name, 'Bina');
  assert.equal(records[1].train, '12952');
  assert.equal(records[2].noOfBerth, '2');
  assert.equal(records[1].flags.pnr, 'AI missed this, please check');
  assert.equal(records[1].requestFrom, '', 'the rules do not guess who it came from');
  assert.equal(records[0].flags.pnr, undefined, 'what the AI did return is not marked');
});

test('nothing is added when the AI found everything', async () => {
  aiReplies(['1', '2', '3'].map((n) => ({ ...FULL, pnr: `652341987${n}` })));
  const { records, missed } = await extractRecords(THREE);
  assert.equal(records.length, 3);
  assert.equal(missed, 0);
});

test('the same PNR pasted twice is only added once', async () => {
  aiReplies([]);
  const { records, missed } = await extractRecords('PNR 6523419871\nTrain 12951\n\nPNR 6523419871\nTrain 12951');
  assert.equal(missed, 1);
  assert.equal(records.length, 1);
});

test('a phone number is never added as a missed request', async () => {
  aiReplies([{ ...FULL, pnr: '6523419871' }]);
  const { missed } = await extractRecords('PNR 6523419871\nTrain 12951\nMob 9123456780\n9123456781');
  assert.equal(missed, 0);
});

test('the basic reader reports nothing as missed', async () => {
  globalThis.fetch = async () => new Response('{}', { status: 503 });
  const { missed, source } = await extractRecords(THREE);
  assert.equal(source, 'rules');
  assert.equal(missed, 0);
});

test('an old priority from the AI still becomes Must or nothing', async () => {
  aiReplies([{ ...FULL, priority: 'Urgent' }]);
  assert.equal((await extractRecords(MESSAGE)).records[0].priority, 'Must');
  aiReplies([{ ...FULL, priority: 'Normal' }]);
  assert.equal((await extractRecords(MESSAGE)).records[0].priority, '');
});

test('a message with no request gives no records', async () => {
  aiReplies([]);
  const { records, source } = await extractRecords('Good morning sir, please see the note.');
  assert.equal(source, 'ai');
  assert.deepEqual(records, []);
});
