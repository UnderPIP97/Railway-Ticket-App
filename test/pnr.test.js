import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { lookupPnr, PnrError } from '../api/_pnr.js';
import handler from '../api/pnr.js';
import { applyPnrDetails, pnrErrorMessage, pnrStatusLine } from '../src/pnr.js';

const PNR = '8412345678';

const REPLY = {
  success: true,
  data: {
    pnr: PNR,
    trainNumber: '12137',
    trainName: 'PUNJAB MAIL',
    from: { code: 'CSMT', time: 'Nov 26, 2026 7:35:00 PM' },
    to: { code: 'PRYJ', time: 'Nov 27, 2026 5:10:00 PM' },
    journeyDate: 'Nov 26, 2026 7:35:00 PM',
    class: '3A',
    quota: 'GN',
    chartStatus: 'chart not prepared',
    passengers: [
      { number: 1, status: 'CNF', coach: 'B2', seat: '11', berth: 'LB', raw: 'CNF/B2/11/LB' },
      { number: 2, status: 'RAC 4', coach: '', seat: '', berth: '', raw: 'RAC 4' },
    ],
  },
};

const okFetch = (reply) => async () => ({ ok: true, status: 200, json: async () => reply });

const DETAILS = {
  train: '12137', date: '26/11/2026', travelClass: '3A', noOfBerth: '2', destination: 'CSMT-PRYJ',
  bookingStatus: 'CNF, RAC 4', chartStatus: 'chart not prepared',
};

test('sends the key and PNR, and passes on only the details the app needs', async () => {
  let sent;
  const fetchImpl = async (url, options) => {
    sent = { url, headers: options.headers };
    return okFetch(REPLY)();
  };
  const details = await lookupPnr(PNR, { apiKey: 'test-key', fetchImpl });
  assert.equal(sent.url, `https://api.irctc.dev/api/v1/pnr/${PNR}`);
  assert.equal(sent.headers['X-API-Key'], 'test-key');
  assert.deepEqual(details, DETAILS);
});

test('a date in a format it does not know is left blank, not guessed', async () => {
  const reply = { data: { ...REPLY.data, journeyDate: '2026/26/11' } };
  const { date } = await lookupPnr(PNR, { apiKey: 'k', fetchImpl: okFetch(reply) });
  assert.equal(date, '');
});

test('a booking with no passengers listed leaves the berth count blank', async () => {
  const reply = { data: { ...REPLY.data, passengers: [] } };
  const { noOfBerth } = await lookupPnr(PNR, { apiKey: 'k', fetchImpl: okFetch(reply) });
  assert.equal(noOfBerth, '');
});

test('a failed lookup throws with its status', async () => {
  const fetchImpl = async () => ({ ok: false, status: 429 });
  await assert.rejects(
    lookupPnr(PNR, { apiKey: 'k', fetchImpl }),
    (error) => error instanceof PnrError && error.status === 429,
  );
});

const RECORD = {
  train: '12137', date: '26/11/2026', name: 'AMIT VERMA', pnr: PNR, travelClass: '', noOfBerth: '', destination: 'csmt - pryj', flags: {},
};

test('blanks are filled and marked as coming from the lookup', () => {
  const updated = applyPnrDetails(RECORD, DETAILS);
  assert.equal(updated.travelClass, '3A');
  assert.equal(updated.noOfBerth, '2');
  assert.equal(updated.flags.travelClass, 'From PNR lookup');
  assert.equal(updated.flags.noOfBerth, 'From PNR lookup');
});

test('a value from the message is never overwritten, a disagreement is flagged', () => {
  const updated = applyPnrDetails({ ...RECORD, travelClass: '2A', noOfBerth: '4' }, DETAILS);
  assert.equal(updated.travelClass, '2A');
  assert.equal(updated.noOfBerth, '4');
  assert.equal(updated.flags.travelClass, 'PNR shows 3A');
  assert.equal(updated.flags.noOfBerth, 'PNR shows 2');
});

test('the same value written differently is not a disagreement, and settles a doubt', () => {
  const updated = applyPnrDetails({ ...RECORD, noOfBerth: '02', flags: { noOfBerth: 'Please check', destination: 'Please check' } }, DETAILS);
  assert.equal(updated.flags.noOfBerth, undefined);
  assert.equal(updated.flags.destination, undefined);
  assert.equal(updated.destination, 'csmt - pryj');
});

test('a passed date stays flagged even when the lookup agrees', () => {
  const updated = applyPnrDetails({ ...RECORD, flags: { date: 'Date has passed' } }, DETAILS);
  assert.equal(updated.flags.date, 'Date has passed');
});

test('a class the app does not know is ignored', () => {
  const updated = applyPnrDetails(RECORD, { ...DETAILS, travelClass: 'FC' });
  assert.equal(updated.travelClass, '');
  assert.equal(updated.flags.travelClass, undefined);
});

test('details left out of the lookup change nothing', () => {
  const updated = applyPnrDetails({ ...RECORD, flags: { train: 'Please check' } }, { train: '' });
  assert.equal(updated.train, '12137');
  assert.equal(updated.flags.train, 'Please check');
});

test('the input record is not changed', () => {
  const flags = { noOfBerth: 'Please check' };
  applyPnrDetails({ ...RECORD, noOfBerth: '2', flags }, DETAILS);
  assert.deepEqual(flags, { noOfBerth: 'Please check' });
});

test('the status line reads well, with or without each part', () => {
  assert.equal(pnrStatusLine(DETAILS), 'CNF, RAC 4 · Chart not prepared');
  assert.equal(pnrStatusLine({ bookingStatus: 'CNF', chartStatus: '' }), 'CNF');
  assert.equal(pnrStatusLine({ bookingStatus: '', chartStatus: '' }), '');
});

test('each failure has a message, with a general one for anything else', () => {
  assert.match(pnrErrorMessage(new Error('not_found')), /not found/i);
  assert.match(pnrErrorMessage(new Error('rate_limited')), /wait/i);
  assert.match(pnrErrorMessage(new TypeError('network down')), /not working/i);
});

const realFetch = globalThis.fetch;
const savedKey = process.env.IRCTC_DEV_KEY;
afterEach(() => {
  globalThis.fetch = realFetch;
  if (savedKey === undefined) delete process.env.IRCTC_DEV_KEY;
  else process.env.IRCTC_DEV_KEY = savedKey;
});

const call = async (req) => {
  const res = {
    setHeader() {},
    end(body) { this.body = JSON.parse(body); },
  };
  await handler({ method: 'POST', headers: { origin: 'https://app.test', host: 'app.test' }, ...req }, res);
  return res;
};

test('the route rejects bad requests without calling the service', async () => {
  process.env.IRCTC_DEV_KEY = 'test-key';
  globalThis.fetch = async () => { throw new Error('should not be called'); };
  assert.equal((await call({ method: 'GET' })).statusCode, 405);
  assert.equal((await call({ headers: { origin: 'https://other.test', host: 'app.test' } })).statusCode, 403);
  assert.equal((await call({ headers: { host: 'app.test' } })).statusCode, 403, 'no Origin header');
  assert.equal((await call({ body: { pnr: '12345' } })).statusCode, 400);
  assert.equal((await call({ body: { pnr: '84123456789/../x' } })).statusCode, 400);
  assert.equal((await call({ body: {} })).statusCode, 400);
});

test('the route reports a missing key without calling the service', async () => {
  delete process.env.IRCTC_DEV_KEY;
  globalThis.fetch = async () => { throw new Error('should not be called'); };
  const res = await call({ body: { pnr: PNR } });
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.error, 'not_configured');
});

test('the route returns the details, and nothing of the raw reply', async () => {
  process.env.IRCTC_DEV_KEY = 'test-key';
  globalThis.fetch = okFetch(REPLY);
  const res = await call({ body: { pnr: PNR } });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { details: DETAILS });
});

test('the route maps failures, and never logs the PNR', async () => {
  process.env.IRCTC_DEV_KEY = 'test-key';
  const logged = [];
  const realError = console.error;
  console.error = (...args) => logged.push(args.join(' '));
  try {
    for (const [upstream, status, error] of [[404, 404, 'not_found'], [429, 429, 'rate_limited'], [401, 502, 'lookup_failed'], [500, 502, 'lookup_failed']]) {
      globalThis.fetch = async () => ({ ok: false, status: upstream });
      const res = await call({ body: { pnr: PNR } });
      assert.equal(res.statusCode, status, `upstream ${upstream}`);
      assert.equal(res.body.error, error);
    }
    globalThis.fetch = async () => { throw new TypeError('network down'); };
    assert.equal((await call({ body: { pnr: PNR } })).statusCode, 502);
  } finally {
    console.error = realError;
  }
  assert.ok(logged.length > 0);
  assert.ok(logged.every((line) => !line.includes(PNR)));
});
