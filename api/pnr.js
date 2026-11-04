import { isSameOrigin, send } from './_http.js';
import { lookupPnr, PnrError } from './_pnr.js';

const ERRORS = {
  404: 'not_found',
  429: 'rate_limited',
};

// A PNR identifies a passenger's booking, so it is sent in the body and never logged
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  if (!isSameOrigin(req)) return send(res, 403, { error: 'forbidden' });

  const apiKey = process.env.IRCTC_DEV_KEY;
  if (!apiKey) return send(res, 503, { error: 'not_configured' });

  const { pnr } = req.body || {};
  if (typeof pnr !== 'string' || !/^\d{10}$/.test(pnr)) return send(res, 400, { error: 'invalid_pnr' });

  try {
    const details = await lookupPnr(pnr, { apiKey });
    return send(res, 200, { details });
  } catch (error) {
    const status = error instanceof PnrError ? error.status : 0;
    if (ERRORS[status]) return send(res, status, { error: ERRORS[status] });
    console.error(`PNR lookup failed: ${status || error.name}`);
    return send(res, 502, { error: 'lookup_failed' });
  }
}
