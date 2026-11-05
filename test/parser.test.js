import test from 'node:test';
import assert from 'node:assert/strict';
import { inferYear, parseBlock } from '../src/parser.js';
import { berthLabel } from '../src/classes.js';
import { checkRecord } from '../src/verify.js';
import { TODAY } from './cases.js';

const MESSAGE = 'PNR: 8412345678\nTrain: 12137\nDOJ: 26/11/2026\nName: AMIT VERMA\nClass: 3AC 2 berth\nFrom LTT To PRYJ\nGM sir\nSleeper for return';
const GOOD = {
  pnr: '8412345678', train: '12137', date: '26/11/2026', name: 'AMIT VERMA',
  travelClass: '3A', noOfBerth: '2', destination: 'LTT-PRYJ', requestFrom: 'GM',
};

test('inferYear rolls past dates to next year', () => {
  assert.equal(inferYear(5, 1, TODAY), 2027);
  assert.equal(inferYear(28, 11, TODAY), 2026);
  assert.equal(inferYear(20, 10, TODAY), 2026, 'a recent date stays in this year');
});

test('rules do not take the train name as the passenger', () => {
  assert.equal(parseBlock('PNR 1234567890\nTRAIN NAME.LTT DADAR EXP\nTRAIN NO.12137\nNAME OF PESSENGER Kavita +3').name, 'Kavita');
  assert.equal(parseBlock('PNR 1234567890\nTrain No. 12137\nTrain Name: DADAR EXPRESS\nPax Name\n1. KAVITA JOSHI +03 WL/99').name, 'KAVITA JOSHI');
});

test('rules read a date written after a dot', () => {
  assert.equal(parseBlock('PNR 1234567890\nDate .05/11/2026').date, '05/11/2026');
});

test('rules read the routes people actually write', () => {
  const route = (line) => parseBlock(`PNR 1234567890\nTrain 12137\n${line}`).destination;
  assert.equal(route('From -=CSMT to GWL'), 'CSMT-GWL');
  assert.equal(route('From.LTT To Hazrat Nizamuddin.'), 'LTT-Hazrat Nizamuddin');
  assert.equal(route('FROM - DADAR TERMINUS (DR) to PCOI'), 'DR-PCOI');
  assert.equal(route('Thane (TNA)\nTo Nandgaon \n(NGN)'), 'TNA-NGN');
  assert.equal(route('From – LTT/ KYN To : PRYJ'), 'LTT-PRYJ');
  assert.equal(route('LTT - RJY'), 'LTT-RJY');
});

test('rules do not take a label as a station', () => {
  assert.equal(parseBlock('PNR 1234567890\nFROM - LOKMANYA').destination, '');
});

test('rules read a short date without a year', () => {
  assert.match(parseBlock('PNR 1234567890\nTrain 12137\nDOJ 28/11').date, /^28\/11\/\d{4}$/);
});

test('rules mark a ticket Must only when the message says so', () => {
  assert.equal(parseBlock('PNR 1234567890\nTrain 12137').priority, '');
  assert.equal(parseBlock('PNR 1234567890\nvery URGENT').priority, 'Must');
  assert.equal(parseBlock('PNR 1234567890\nemergency').priority, 'Must');
  assert.equal(parseBlock('PNR 1234567890\nImp che').priority, 'Must');
  assert.equal(parseBlock('PNR 1234567890\nthis is a must').priority, 'Must');
  assert.equal(parseBlock('PNR 1234567890\nnormal').priority, '', 'normal is nothing');
  assert.equal(parseBlock('Rajendra Impex\nPNR 1234567890').priority, '', 'imp inside a word does not count');
});

const pnrSpellings = [
  'PNR: 8412345678',
  'PNR NO.8412345678',
  'Pnr no.8412345678',
  'PNR -8412345678',
  'PNR- 8412345678',
  'P.N.R No. 8412345678',
  'PNR number 8412345678',
  'PNR 841 234 5678',
  'Ticket no 8412345678',
];

pnrSpellings.forEach((text) => {
  test(`rules read a PNR written as: ${text}`, () => {
    assert.equal(parseBlock(text).pnr, '8412345678');
  });
});

test('rules do not take a phone number as the PNR', () => {
  assert.equal(parseBlock('Train 12137\nMob 9876543210').pnr, '');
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
  ['travelClass', '1A', 'Not in message', 'a class not in the message'],
  ['noOfBerth', '3 berths', 'Should be a number', 'the wrong berth format'],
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
  assert.deepEqual(checkRecord({ travelClass: 'SL' }, 'Sleeper class, two people', TODAY), {});
  assert.deepEqual(checkRecord({ travelClass: '3A' }, '3AC 1 seat', TODAY), {});
  assert.deepEqual(checkRecord({ travelClass: '2A' }, 'Class AC 2 Tier.', TODAY), {});
  assert.deepEqual(checkRecord({ travelClass: '3A' }, 'Class-3rdAC', TODAY), {});
});

const readings = [
  ['Class-3rdAC', '3A', '1'],
  ['Class AC 2 Tier.', '2A', '1'],
  ['Class - 3AC\nBerth - 01', '3A', '1'],
  ['CLASS - 3A\nNAME - Rohit +03', '3A', '4'],
  ['Name Rohit+1 SL LTT to ASR', 'SL', '2'],
  ['2AC 1 seat', '2A', '1'],
  ['SL 2 berths', 'SL', '2'],
  ['CC 2 NDLS-KLK', 'CC', '2'],
  ['3A 05/11/2026', '3A', '1'],
  ['CLASS. 2A\nIf not 2A then 3A', '2A', '1'],
  ['Sleeper class', 'SL', '1'],
  ['PATIL R S +03 WL/167\nMo no +91 9000000002', '', '4'],
  ['Name Rohit\nMob +91 9000000002', '', ''],
];

readings.forEach(([text, travelClass, noOfBerth]) => {
  test(`rules read class and count from: ${text.split('\n')[0]}`, () => {
    const result = parseBlock(text);
    assert.equal(result.travelClass, travelClass);
    assert.equal(result.noOfBerth, noOfBerth);
  });
});

test('exports keep one berth column written like 3A-2', () => {
  assert.equal(berthLabel({ travelClass: '3A', noOfBerth: '2' }), '3A-2');
  assert.equal(berthLabel({ travelClass: '', noOfBerth: '4' }), '4');
  assert.equal(berthLabel({ travelClass: 'SL', noOfBerth: '' }), 'SL');
});

test('accepts a PNR written with spaces', () => {
  assert.deepEqual(checkRecord({ pnr: '8412345670' }, 'PNR 841 234 5670', TODAY), {});
});
