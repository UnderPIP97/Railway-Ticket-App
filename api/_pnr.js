// Looks up a PNR with irctc.dev, an unofficial service. Only the details the app
// needs are passed on, the rest of its reply is dropped.

const API_URL = 'https://api.irctc.dev/api/v1/pnr';
const TIMEOUT_MS = 8000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export class PnrError extends Error {
  constructor(status) {
    super(`PNR lookup returned ${status}`);
    this.status = status;
  }
}

// "Nov 5, 2026 4:00:00 PM" -> "05/11/2026". Read as text so the server's time zone can't shift the day.
const toDate = (value) => {
  const match = String(value ?? '').match(/^([a-z]{3})[a-z]* (\d{1,2}), (\d{4})/i);
  const month = match ? MONTHS.indexOf(match[1].toLowerCase()) : -1;
  if (month < 0) return '';
  return `${match[2].padStart(2, '0')}/${String(month + 1).padStart(2, '0')}/${match[3]}`;
};

const toRoute = (from, to) => (from?.code && to?.code ? `${from.code}-${to.code}` : '');

export const lookupPnr = async (pnr, { apiKey, fetchImpl = fetch }) => {
  const response = await fetchImpl(`${API_URL}/${pnr}`, {
    headers: { 'X-API-Key': apiKey },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new PnrError(response.status);

  const body = await response.json();
  if (body.success === false) throw new PnrError(404);

  const data = body.data ?? body;
  const passengers = Array.isArray(data.passengers) ? data.passengers : [];
  return {
    train: String(data.trainNumber ?? ''),
    date: toDate(data.journeyDate),
    travelClass: String(data.class ?? ''),
    noOfBerth: passengers.length ? String(passengers.length) : '',
    destination: toRoute(data.from, data.to),
    bookingStatus: passengers.map(({ status }) => status).filter(Boolean).join(', '),
    chartStatus: String(data.chartStatus ?? ''),
  };
};
