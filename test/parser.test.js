import test from 'node:test';
import assert from 'node:assert/strict';
import { inferYear, parseBlock } from '../src/parser.js';
import { checkRecord } from '../src/verify.js';
import { TODAY } from './cases.js';

const MESSAGE = 'PNR: 8412345678\nTrain: 12137\nDOJ: 26/11/2026\nName: AMIT VERMA\nClass: 3AC 2 berth\nFrom LTT To PRYJ\nGM sir\nSleeper for return';
const GOOD = {
  pnr: '8412345678', train: '12137', date: '26/11/2026', name: 'AMIT VERMA',
  noOfBerth: '3A-2', destination: 'LTT-PRYJ', requestFrom: 'GM',
};

test('inferYear rolls past dates to next year', () => {
  assert.equal(inferYear(5, 1, TODAY), 2027);
  assert.equal(inferYear(28, 11, TODAY), 2026);
  assert.equal(inferYear(20, 10, TODAY), 2026, 'a recent date stays in this year');
});

test('rules read a short date without a year', () => {
  assert.match(parseBlock('PNR 1234567890\nTrain 12137\nDOJ 28/11').date, /^28\/11\/\d{4}$/);
});

test('a correct record has no flags', () => {
  assert.deepEqual(checkRecord(GOOD, MESSAGE, TODAY), {});
});

test('blank fields are not flagged here, the form already marks them', () => {
  assert.deepEqual(checkRecord({ ...GOOD, train: '' }, MESSAGE, TODAY), {});
});

const flagged = [
  ['pnr', '8412345679', 'Not in message', 'a PNR the message never contained'],
  ['pnr', '84123456', 'Should be 10 digits', 'a short PNR'],
  ['train', '99999', 'Not in message', 'an invented train'],
  ['train', '12', 'Should be 4 or 5 digits', 'a short train number'],
  ['date', '27/11/2026', 'Not in message', 'a different day'],
  ['date', '31/02/2027', 'Not a valid date', 'an impossible date'],
  ['date', '2026-11-26', 'Should be DD/MM/YYYY', 'the wrong date format'],
  ['name', 'AMIT SHARMA', 'Not in message', 'an invented surname'],
  ['noOfBerth', '1A-2', 'Not in message', 'a class not in the message'],
  ['noOfBerth', '3 berths', 'Should be like 3A-2', 'the wrong berth format'],
  ['destination', 'LTT-NDLS', 'Not in message', 'an invented station'],
  ['destination', 'LTT', 'Should be like LTT-RJY', 'only one station'],
  ['requestFrom', 'DRM', 'Not in message', 'an invented authority'],
];

flagged.forEach(([field, value, note, name]) => {
  test(`flags ${name}`, () => {
    assert.equal(checkRecord({ ...GOOD, [field]: value }, MESSAGE, TODAY)[field], note);
  });
});

test('flags a journey date already gone', () => {
  const message = 'PNR 8412345678 DOJ 01/10/2026';
  assert.equal(checkRecord({ date: '01/10/2026' }, message, TODAY).date, 'Date has passed');
});

test('accepts a month written as a word', () => {
  assert.deepEqual(checkRecord({ date: '03/12/2026' }, 'Journey date 3rd Dec', TODAY), {});
});

test('accepts a converted class name', () => {
  assert.deepEqual(checkRecord({ noOfBerth: 'SL-2' }, 'Sleeper class, two people', TODAY), {});
  assert.deepEqual(checkRecord({ noOfBerth: '3A-1' }, '3AC 1 seat', TODAY), {});
});

test('accepts a PNR written with spaces', () => {
  assert.deepEqual(checkRecord({ pnr: '8412345670' }, 'PNR 841 234 5670', TODAY), {});
});
