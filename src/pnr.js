// Fetches a booking's details by PNR when asked, and checks them against the ticket.
// The source is unofficial, so it fills blanks and raises doubts but never overwrites.

import { normalizeClass } from './classes.js';

const REQUEST_TIMEOUT_MS = 12000;

// How to compare each field, so "csmt - gwl" matches "CSMT-GWL"
const COMPARE = {
  train: (value) => value.replace(/\D/g, ''),
  date: (value) => value.trim(),
  travelClass: normalizeClass,
  noOfBerth: (value) => String(Number(value)),
  destination: (value) => value.toUpperCase().replace(/[^A-Z-]/g, ''),
};

const ERROR_MESSAGES = {
  not_found: 'PNR not found. It may be wrong or too old.',
  rate_limited: 'Too many lookups. Please wait a minute and try again.',
  not_configured: 'PNR lookup is not set up yet.',
};

export const isValidPnr = (pnr) => /^\d{10}$/.test(pnr);

export const pnrErrorMessage = (error) => ERROR_MESSAGES[error.message] || 'PNR lookup is not working right now.';

export const confirmTktUrl = (pnr) => `https://www.confirmtkt.com/pnr-status/${pnr}`;

export const fetchPnrDetails = async (pnr) => {
  const response = await fetch('/api/pnr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({ pnr }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'lookup_failed');
  return body.details;
};

export const applyPnrDetails = (record, details) => {
  const found = { ...details, travelClass: normalizeClass(details.travelClass || '') };
  const updated = { ...record, flags: { ...record.flags } };

  Object.entries(COMPARE).forEach(([field, normalize]) => {
    if (!found[field]) return;
    if (!record[field]) {
      updated[field] = found[field];
      updated.flags[field] = 'From PNR lookup';
    } else if (normalize(record[field]) !== normalize(found[field])) {
      updated.flags[field] = `PNR shows ${found[field]}`;
    } else if (record.flags?.[field] !== 'Date has passed') {
      // A second source agrees, so the doubt is settled. A passed date is still a passed date.
      delete updated.flags[field];
    }
  });
  return updated;
};

export const pnrStatusLine = ({ bookingStatus, chartStatus }) => {
  const chart = chartStatus ? chartStatus[0].toUpperCase() + chartStatus.slice(1) : '';
  return [bookingStatus, chart].filter(Boolean).join(' · ');
};
