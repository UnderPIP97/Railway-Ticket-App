import test from 'node:test';
import assert from 'node:assert/strict';
import { addMobiles, findMobiles, formatMobile } from '../src/mobile.js';
import { applyEdit, filterRecords, loadRecords, toSavedRecord } from '../src/history.js';

const numbers = (text) => findMobiles(text).numbers;

test('a labelled mobile is read however it is written', () => {
  ['Mob 9876543210', 'MOB NO - 9876543210', 'Mob no. - 9876543210', 'Mob. 9876543210', 'Mobile no. 98765 43210',
    'Mo no +91 9876543210', 'Contact: +91-98765-43210', 'Ph. 09876543210', 'Whatsapp 919876543210', '(Mob) 9876543210',
    'Mob (+91) 98765 43210', 'Mob: 0091 9876543210', 'Mobile +919876543210']
    .forEach((line) => assert.deepEqual(findMobiles(`PNR 8412345678\n${line}\nClass 3A`), { numbers: ['9876543210'], sure: true }, line));
});

test('two numbers for one passenger are both kept', () => {
  assert.deepEqual(numbers('PNR 8412345678\n(Mob) 9876543210\n     9876543211'), ['9876543210', '9876543211']);
  assert.deepEqual(numbers('Mob 9876543210 / 9876543211'), ['9876543210', '9876543211']);
});

test('a PNR, train number or landline is never taken as a mobile', () => {
  assert.deepEqual(numbers('PNR: 8412345678\nTrain 12137\nDOJ 30/12/2026'), []);
  assert.deepEqual(numbers('PNR 841 2345678\nPh 022 2262 1234'), []);
  assert.deepEqual(addMobiles([{ pnr: '8412345678', flags: {} }], 'Mob 9876543210\n12137\n8412345678')[0].mobile, '+91-9876543210');
});

test('a number with no label is used but marked for checking', () => {
  const [record] = addMobiles([{ pnr: '8412345678', flags: {} }], 'PNR 8412345678\nAsha Rao\n9876543210');
  assert.equal(record.mobile, '+91-9876543210');
  assert.equal(record.flags.mobile, 'Please check');
});

test('each ticket gets the mobile from its own message', () => {
  const text = 'PNR 8412345671\nName Asha\nMob 9876543210\n\nPNR 8412345672\nName Ravi\n\nPNR 8412345673\nName Meera\nMob 9876543213';
  const records = ['8412345673', '8412345671', '8412345672'].map((pnr) => ({ pnr, flags: {} }));
  assert.deepEqual(addMobiles(records, text).map(({ mobile }) => mobile), ['+91-9876543213', '+91-9876543210', '']);
});

test('a mobile is saved, edited and searchable', () => {
  const saved = toSavedRecord({ pnr: '8412345678', mobile: '9876543210' });
  assert.equal(saved.mobile, '+91-9876543210');
  assert.equal(applyEdit(saved, { ...saved, mobile: '9876543211' }).mobile, '+91-9876543211');
  assert.equal(filterRecords([saved], { query: '98765' }).length, 1);
});

test('every number is written once with +91-, whatever was in front', () => {
  ['9876543210', '+91 9876543210', '+91-9876543210', '919876543210', '09876543210', '98765 43210']
    .forEach((typed) => assert.equal(formatMobile(typed), '+91-9876543210', typed));
  assert.equal(formatMobile('9123456780'), '+91-9123456780');
  assert.equal(formatMobile('9876543210 / +91 9876543211'), '+91-9876543210 / +91-9876543211');
  assert.equal(formatMobile('98765'), '98765');
  assert.equal(formatMobile(undefined), '');
});

test('numbers saved before the +91- format gain it when loaded', () => {
  const storage = { getItem: () => JSON.stringify([{ pnr: '8412345678', mobile: '9876543210' }, { pnr: '8412345679' }]) };
  assert.deepEqual(loadRecords(storage).map(({ mobile }) => mobile), ['+91-9876543210', undefined]);
});
