import test from 'node:test';
import assert from 'node:assert/strict';
import { STATEMENT_HEAD, STATEMENT_WIDTHS, statementRows } from '../src/statement.js';
import { applyEdit, toSavedRecord } from '../src/history.js';

const ticket = (extra = {}) => ({
  train: '12105', date: '05/12/2026', name: 'Asha Kulkarni', mobile: '9876543210', pnr: '1234567890', travelClass: '3A', noOfBerth: '2',
  destination: 'CSMT-NGP', requestFrom: 'SECY CR', requestInitial: 'J', priority: '', ...extra,
});

test('a statement row follows the sheet: dotted date, capital name, mobile, route split into FROM and TO', () => {
  assert.deepEqual(statementRows([ticket()])[0], ['12105', '05.12.2026', 'ASHA KULKARNI', '1234567890', '3A', '2', 'CSMT', 'NGP', '', 'SECY CR', 'J', '9876543210']);
});

test('a Must ticket shows MUST under RMK', () => {
  assert.equal(statementRows([ticket({ priority: 'Must' })])[0][8], 'MUST');
});

test('every box has a width, and together they fill the landscape page', () => {
  assert.equal(STATEMENT_WIDTHS.length, statementRows([ticket()])[0].length);
  assert.equal(STATEMENT_WIDTHS.reduce((sum, width) => sum + width, 0), 273);
});

test('Request From and the initial are both optional', () => {
  const [row] = statementRows([ticket({ requestFrom: '', requestInitial: undefined })]);
  assert.deepEqual(row.slice(9, 11), ['', '']);
});

test('the heading has one REQ FROM over its two boxes', () => {
  assert.equal(STATEMENT_HEAD.length + 1, statementRows([ticket()])[0].length);
  assert.equal(STATEMENT_HEAD.at(-2), 'REQ FROM');
  assert.equal(STATEMENT_HEAD.at(-1), 'MOBILE');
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
