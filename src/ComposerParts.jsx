import { useMemo } from 'react';
import { findMobiles } from './mobile.js';
import { parseMessages, parseBlock, splitMessages } from './parser.js';

const FIELDS = [
  { label: 'PNR', field: 'pnr' },
  { label: 'Train', field: 'train' },
  { label: 'Date', field: 'date' },
  { label: 'Name', field: 'name' },
  { label: 'Mobile', field: 'mobile' },
  { label: 'Class', field: 'travelClass' },
  { label: 'Berth', field: 'noOfBerth' },
  { label: 'Route', field: 'destination' },
  { label: 'From', field: 'requestFrom' },
];

// Lights up each field as soon as it is recognised in the message
export function DetectChips({ text }) {
  const { found, requests } = useMemo(() => {
    const blocks = splitMessages(text).map((message) => ({ ...parseBlock(message), mobile: findMobiles(message).numbers[0] }));
    return {
      found: FIELDS.filter(({ field }) => blocks.some((block) => block[field])).map(({ field }) => field),
      requests: parseMessages(text).length,
    };
  }, [text]);

  return (
    <div className="detect" aria-label={`${found.length} of ${FIELDS.length} details found`}>
      {FIELDS.map(({ label, field }) => {
        const on = found.includes(field);
        return (
          <span key={field} className={`chip ${on ? 'on' : ''}`}>
            <i aria-hidden="true" />
            {label}
          </span>
        );
      })}
      {requests > 1 && <span key={requests} className="chip chip--count">{requests} requests</span>}
    </div>
  );
}
