import { useEffect, useMemo, useState } from 'react';
import { parseMessages, parseBlock, splitMessages } from './parser.js';

const HINTS = [
  'Paste a WhatsApp request…',
  'PNR, train, date, berths, route…',
  'One request or many at once…',
  'Forwarded messages work too…',
];

// Types each hint out and erases it again, sits over the empty message box
export function TypedHint() {
  const [text, setText] = useState(HINTS[0]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let hint = 0;
    let length = HINTS[0].length;
    let erasing = true;
    let timer;
    const step = () => {
      if (erasing) {
        length -= 1;
        if (length <= 0) {
          erasing = false;
          hint = (hint + 1) % HINTS.length;
        }
      } else {
        length += 1;
      }
      setText(HINTS[hint].slice(0, Math.max(length, 0)));
      const finished = !erasing && length >= HINTS[hint].length;
      if (finished) erasing = true;
      timer = setTimeout(step, finished ? 2200 : erasing ? 22 : 42);
    };
    timer = setTimeout(step, 2400);
    return () => clearTimeout(timer);
  }, []);

  return <span className="typed-hint" aria-hidden="true">{text}<i /></span>;
}

const FIELDS = [
  { label: 'PNR', field: 'pnr' },
  { label: 'Train', field: 'train' },
  { label: 'Date', field: 'date' },
  { label: 'Name', field: 'name' },
  { label: 'Class', field: 'travelClass' },
  { label: 'Berth', field: 'noOfBerth' },
  { label: 'Route', field: 'destination' },
  { label: 'From', field: 'requestFrom' },
];

// Lights up each field as soon as it is recognised in the message
export function DetectChips({ text }) {
  const { found, requests } = useMemo(() => {
    const blocks = splitMessages(text).map(parseBlock);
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
