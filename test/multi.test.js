import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBlock, splitMessages } from '../src/parser.js';
import { CASES } from './cases.js';

const pasted = CASES.filter(({ title }) => title.startsWith('five messages'));

pasted.forEach(({ title, text, expected }) => {
  test(`rules separate ${title}`, () => {
    const pnrs = splitMessages(text).map(parseBlock).map(({ pnr }) => pnr);
    assert.deepEqual(pnrs, expected.map(({ pnr }) => pnr));
  });
});

const message = (pnr, name) => `R/Sir,\nPNR - ${pnr}\nTrain No - 12141\nDOJ - 05.11.2026\nClass - 3A\nNAME - ${name} +03\n \nRef GM.\nRegards`;

test('each message keeps its own details', () => {
  const [first, second] = splitMessages(`${message('7000000001', 'Asha')}\n\n${message('7000000002', 'Bina')}`).map(parseBlock);
  assert.equal(first.pnr, '7000000001');
  assert.equal(first.name, 'Asha');
  assert.equal(second.pnr, '7000000002');
  assert.equal(second.name, 'Bina');
});

test('name-first messages stuck together still split at the name', () => {
  const one = 'Name-Asha\nTrain no. : 12141\nPnr no.7000000005\nClass-3rdAC';
  const two = 'Name-Bina\nTrain no. : 12142\nPnr no.7000000006\nClass-2A';
  const [first, second] = splitMessages(`${one}\n${two}`).map(parseBlock);
  assert.equal(first.name, 'Asha');
  assert.equal(first.pnr, '7000000005');
  assert.equal(second.name, 'Bina');
  assert.equal(second.pnr, '7000000006');
});

test('a message with both a train name and number is not cut in half', () => {
  const one = 'PNR 7000000003\nTRAIN NAME.LTT HW AC EXP\n TRAIN NO.12171\nDate .05/11/2026\nNAME OF PESSENGER Asha +3\nCLASS. 2A\nThanks. Ravi';
  const two = 'Name-Bina\nTrain no. : 12141\nPnr no.7000000006\nClass-3rdAC';
  const blocks = splitMessages(`${one}\n${two}`);
  assert.equal(blocks.length, 2);
  assert.equal(parseBlock(blocks[0]).train, '12171');
  assert.equal(parseBlock(blocks[1]).name, 'Bina');
});

test('a sign-off after a blank line closes the message, even with nothing after it', () => {
  const one = 'PNR 7000000001\nNAME - Asha +03\n \nRef RPF Inspector.\nRegards';
  const two = 'PNR 7000000004\nTrain 12171\nName Bina';
  const blocks = splitMessages(`${one}\n${two}`);
  assert.equal(blocks.length, 2);
  assert.match(blocks[0], /RPF/);
  assert.doesNotMatch(blocks[1], /RPF/);
});

test('one message with a blank line inside stays one record', () => {
  assert.equal(splitMessages('R/Sir,\nRequest for Quota please\n\nDOJ - 05.11.2026\nPNR - 7000000007\nName - Asha').length, 1);
});

test('a single message with no PNR label is still read', () => {
  assert.equal(splitMessages('Train 12137\nDOJ 26/11/2026\nName Asha').length, 1);
});

test('a greeting is not mistaken for a passenger on the next message', () => {
  const blocks = splitMessages(`${message('7000000001', 'Asha')}\n${message('7000000002', 'Bina')}`);
  assert.equal(blocks.length, 2);
  assert.match(blocks[1], /^R\/Sir/);
});

const SPACED = `[11:03 pm, 4/11/2026] Ramesh Office: Request for EQ pl:

PNR:7000000011,

TRN:12859,
{Geetanjali Exp}

DOJ:05-11-26,

Class: 3A,

From: CSMT to TATA,

Name: ASHA RAO,

Gender: Female

Age: 42+

(Mob) 9000000001
             9000000002
[11:04 pm, 4/11/2026] Ramesh Office: Request for EQ

PNR - 7000000012
Train - 22221 NZM Rajdhani
DOJ - 05/11/2026
Class - 2AC
From - CSMT
To - NZM
P1 - Bina Shah - F 26
Mob no. - 9000000003`;

test('blank lines between every field do not break a message apart', () => {
  const blocks = splitMessages(SPACED);
  assert.equal(blocks.length, 2);
  const [first, second] = blocks.map(parseBlock);
  assert.deepEqual([first.pnr, first.train, first.name, first.travelClass, first.destination], ['7000000011', '12859', 'ASHA RAO', '3A', 'CSMT-TATA']);
  assert.deepEqual([second.pnr, second.train, second.name, second.travelClass, second.destination], ['7000000012', '22221', 'Bina Shah', '2A', 'CSMT-NZM']);
  assert.ok(!blocks.join().includes('Ramesh'), 'sender and time are dropped');
});

test('the same messages split the same way with the timestamps gone', () => {
  const plain = SPACED.replace(/\[.*?\] Ramesh Office: /g, '');
  assert.deepEqual(splitMessages(plain).map(parseBlock).map(({ name }) => name), ['ASHA RAO', 'Bina Shah']);
});

test('every timestamp format WhatsApp uses starts a new message', () => {
  ['[04/11, 10:30] Asha:', '[11:03 pm, 4/11/2026] Asha R:', '[4/11/2026, 23:03] Asha:', '4/11/2026, 11:03 pm - Asha:', '04/11/26, 23:03 - Asha:'].forEach((stamp) => {
    const blocks = splitMessages(`${stamp} PNR 7000000021\nName Bina\n${stamp} PNR 7000000022\nName Cara`);
    assert.deepEqual(blocks.map(parseBlock).map(({ pnr }) => pnr), ['7000000021', '7000000022'], stamp);
    assert.ok(!blocks.join().includes('Asha'), stamp);
  });
});

test('a timestamp with no sender does not swallow the PNR label', () => {
  assert.equal(parseBlock(splitMessages('[10:30] PNR: 7000000031\nName Bina')[0]).pnr, '7000000031');
});

test('spread-out fields with the name first stay with their own PNR', () => {
  const text = 'Name Asha\n\nPNR 7000000041\n\nDOJ 05/11/2026\n\nName Bina\n\nPNR 7000000042\n\nDOJ 06/11/2026';
  const [first, second] = splitMessages(text).map(parseBlock);
  assert.deepEqual([first.name, first.pnr, first.date], ['Asha', '7000000041', '05/11/2026']);
  assert.deepEqual([second.name, second.pnr, second.date], ['Bina', '7000000042', '06/11/2026']);
});
