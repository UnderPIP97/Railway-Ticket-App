// Everything saved on this device: what is coming up, what still needs doing, and a way
// to find and export any of it.

import { useMemo, useState } from 'react';
import { berthLabel } from './classes.js';
import { dashboardStats, filterRecords, groupByJourney, sortByJourney } from './history.js';

const PERIODS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'today', label: 'Today' },
  { key: 'past', label: 'Past' },
  { key: 'all', label: 'All' },
];

const route = (destination) => {
  const [from = '—', to = '—'] = (destination || '').split('-').map((part) => part.trim()).filter(Boolean);
  return [from, to];
};

const EMPTY_TEXT = {
  upcoming: 'No upcoming journeys. Check Past or All for older records.',
  today: 'No journeys today.',
  past: 'No past journeys yet.',
  all: 'No records match.',
};

function DashboardRow({ record, leaving, onToggleDone, onEdit, onDelete }) {
  const [from, to] = route(record.destination);
  return (
    <div className={`stub dash-row ${record.done ? 'is-done' : ''} ${leaving ? 'stub--out' : ''}`}>
      <button
        type="button"
        className="done-toggle"
        aria-pressed={record.done}
        aria-label={`${record.done ? 'Mark as not done' : 'Mark as done'}: ${record.name || record.pnr}`}
        onClick={() => onToggleDone(record.id)}
      >
        <span aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 13l5 5L20 7" />
          </svg>
        </span>
      </button>
      <div className="stub-body">
        <p className="stub-route">{from} <i>→</i> {to}<span className="stub-train">{record.train}</span></p>
        <p className="stub-name">{record.name} · <span className="nowrap">{berthLabel(record)}</span></p>
        <p className="stub-meta">PNR {record.pnr}</p>
        {record.mobile && <p className="stub-meta">Mobile {record.mobile}</p>}
        <div className="rec-tags">
          {(record.requestFrom || record.requestInitial) && <span className="tag">{[record.requestFrom, record.requestInitial].filter(Boolean).join(' · ')}</span>}
          {record.priority && <span className="tag tag--must">{record.priority}</span>}
          {record.exportedAt && <span className="tag tag--quiet">Exported</span>}
        </div>
      </div>
      <div className="stub-actions">
        <button type="button" className="stub-edit" onClick={() => onEdit(record)} aria-label={`Edit record for ${record.name || record.pnr}`}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
        </button>
        <button type="button" className="stub-del" onClick={() => onDelete(record.id)} aria-label={`Delete record for ${record.name || record.pnr}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function Dashboard({ records, removingIds, onBack, onToggleDone, onEdit, onDelete, onDeleteAll, onExcel, onPDF }) {
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('upcoming');
  const [pendingOnly, setPendingOnly] = useState(false);

  const stats = useMemo(() => dashboardStats(records), [records]);
  const shown = useMemo(() => filterRecords(records, { query, period, pendingOnly }), [records, query, period, pendingOnly]);
  const groups = useMemo(() => groupByJourney(shown, period), [shown, period]);

  return (
    <div className="sheet sheet--slide dash">
      <section className="intro intro--row">
        <button className="btn-back" onClick={onBack} aria-label="Back to AI Assist">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
        </button>
        <div>
          <h1 className="title title--sm">Dashboard</h1>
          <p className="greet">{records.length} record{records.length === 1 ? '' : 's'} saved on this device</p>
        </div>
      </section>

      <div className="stats">
        <div className="stat"><b>{stats.today}</b><span>Travelling today</span></div>
        <div className="stat"><b>{stats.nextWeek}</b><span>Next 7 days</span></div>
        <div className="stat"><b>{stats.mustPending}</b><span>Must pending</span></div>
      </div>

      {records.length > 0 ? (
        <>
          <label className="dash-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.500-3.500" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search PNR, name, train, route"
              aria-label="Search records"
            />
          </label>

          <div className="dash-filters">
            <div className="dash-chips" role="group" aria-label="Journey date">
              {PERIODS.map(({ key, label }) => (
                <button key={key} type="button" className="dash-chip" aria-pressed={period === key} onClick={() => setPeriod(key)}>
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="dash-chip dash-chip--toggle" aria-pressed={pendingOnly} onClick={() => setPendingOnly((value) => !value)}>
              Not done
            </button>
          </div>

          {groups.map((group) => (
            <section key={group.key} className="dash-group">
              <h2 className="dash-day">{group.label}<span>{group.records.length}</span></h2>
              <div className="rec-list">
                {group.records.map((record) => (
                  <DashboardRow
                    key={record.id}
                    record={record}
                    leaving={removingIds.includes(record.id)}
                    onToggleDone={onToggleDone}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            </section>
          ))}

          {shown.length === 0 && <p className="stats-note">{query ? `Nothing matches "${query}".` : EMPTY_TEXT[period]}</p>}

          <button type="button" className="link-danger dash-delete-all" onClick={onDeleteAll}>Delete all saved records</button>
        </>
      ) : (
        <p className="stats-note">Records you add will be saved here, even after you close the page.</p>
      )}

      {shown.length > 0 && (
        <div className="action-bar">
          <div className="action-bar-inner">
            <div className="action-meta">
              <span key={shown.length} className="action-count">{shown.length}</span>
              <span className="action-label">showing</span>
            </div>
            <div className="action-btns">
              {/* Exports read earliest journey first, whichever way the list is grouped */}
              <button className="btn-excel" onClick={() => onExcel(sortByJourney(shown))}>Excel</button>
              <button className="btn-pdf" onClick={() => onPDF(sortByJourney(shown))}>PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
