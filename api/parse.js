import { extractRecords, GroqError } from './_groq.js';

const MAX_LENGTH = 20000;

const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

// Only the app's own pages may call this, so others can't use up the free quota.
// A browser always sends Origin on a POST.
const isSameOrigin = (req) => {
  const { origin } = req.headers;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

// Message text is passenger data, so it is never logged
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  if (!isSameOrigin(req)) return send(res, 403, { error: 'forbidden' });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return send(res, 503, { error: 'not_configured' });

  const { text, today } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return send(res, 400, { error: 'empty_message' });
  if (text.length > MAX_LENGTH) return send(res, 413, { error: 'message_too_long' });

  const todayIso = /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : new Date().toISOString().slice(0, 10);

  try {
    const records = await extractRecords(text, {
      apiKey,
      today: todayIso,
      model: process.env.GROQ_MODEL || undefined,
    });
    return send(res, 200, { records });
  } catch (error) {
    const status = error instanceof GroqError ? error.status : 0;
    console.error(`Groq parse failed: ${status || error.name}`);
    return send(res, status === 429 ? 429 : 502, { error: status === 429 ? 'rate_limited' : 'parse_failed' });
  }
}
