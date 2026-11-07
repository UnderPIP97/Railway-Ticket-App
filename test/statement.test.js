import test from 'node:test';
import assert from 'node:assert/strict';
import { STATEMENT_HEAD, statementRows } from '../src/statement.js';
import { applyEdit, toSavedRecord } from '../src/history.js';

const ticket = (extra = {}) => ({
  train: '12105', date: '05/12/2026', name: 'Asha Kulkarni', pnr: '1234567890', travelClass: '3A', noOfBerth: '2',
  destination: 'CSMT-NGP', requestFrom: 'SECY CR', requestInitial: 'J', priority: '', ...extra,
});

test('a statement row follows the sheet: dotted date, capital name, route split into FROM and TO', () => {
  assert.deepEqual(statementRows([ticket()])[0], ['12105', '05.12.2026', 'ASHA KULKARNI', '1234567890', '3A', '2', 'CSMT', 'NGP', '', 'SECY CR', 'J']);
});

test('a Must ticket shows IMP under RMK', () => {
  assert.equal(statementRows([ticket({ priority: 'Must' })])[0][8], 'IMP');
});

test('Request From and the initial are both optional', () => {
  const [row] = statementRows([ticket({ requestFrom: '', requestInitial: undefined })]);
  assert.deepEqual(row.slice(9), ['', '']);
});

test('the heading has one REQ FROM over its two boxes', () => {
  assert.equal(STATEMENT_HEAD.length + 1, statementRows([ticket()])[0].length);
  assert.equal(STATEMENT_HEAD.at(-1), 'REQ FROM');
});

test('rows keep the order they are given', () => {
  const rows = statementRows([ticket({ name: 'B' }), ticket({ name: 'A' })]);
  assert.deepEqual(rows.map((row) => row[2]), ['B', 'A']);
});

test('the initial is saved and edited like the other details', () => {
  const saved = toSavedRecord(ticket());
  assert.equal(saved.requestInitial, 'J');
  assert.equal(applyEdit(saved, { ...saved, requestInitial: 'K' }).requestInitial, 'K');
});
