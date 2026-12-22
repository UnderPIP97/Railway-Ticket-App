import { Fragment, useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import TrainScene from './Scene.jsx';
import Dashboard from './Dashboard.jsx';
import { DetectChips } from './ComposerParts.jsx';
import { extractRecords } from './extract.js';
import { TRAVEL_CLASSES, berthLabel } from './classes.js';
import { addByJourney, applyEdit, isListInJourneyOrder, isRecordsKey, loadRecords, moveInList, normalizeDate, saveRecords, sortListByJourney, toPickerDate, toSavedRecord } from './history.js';
import { STATEMENT_HEAD, STATEMENT_WIDTHS, statementRows, statementTitleImage } from './statement.js';
import { applyPnrDetails, confirmTktUrl, fetchPnrDetails, isValidPnr, pnrErrorMessage, pnrStatusLine } from './pnr.js';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// "LTT-RJY" -> ['LTT', 'RJY']
const splitRoute = (destination) => {
  const [from = '—', to = '—'] = (destination || '').split('-').map(s => s.trim()).filter(Boolean);
  return [from, to];
};

const ClipboardIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="8" y="3" width="8" height="4" rx="1" />
    <path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
  </svg>
);

const ChevronIcon = ({ up }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
  </svg>
);

const PencilIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const BackIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </svg>
);

const ArrowUpIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

// Big origin-to-destination line at the top of a ticket
function TicketRoute({ destination }) {
  const [from, to] = splitRoute(destination);
  return (
    <div className="route" aria-label={`Route ${from} to ${to}`}>
      <span className="route-stn">{from}</span>
      <span className="route-track" aria-hidden="true">
        <span className="route-run">
          <span className="route-train">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C7.6 2 4 2.5 4 6v9.5A3.5 3.5 0 0 0 7.5 19L6 20.5v.5h2.2l2-2h3.6l2 2H18v-.5L16.5 19a3.5 3.5 0 0 0 3.5-3.5V6c0-3.5-3.6-4-8-4zM7.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3.5-6H6V6h5v4zm2 0V6h5v4h-5zm3.5 6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" />
            </svg>
          </span>
        </span>
      </span>
      <span className="route-stn">{to}</span>
    </div>
  );
}

function MustToggle({ value, onChange }) {
  const on = value === 'Must';
  return (
    <button type="button" className="must-toggle" role="switch" aria-checked={on} onClick={() => onChange(on ? '' : 'Must')}>
      Importance: Must
      <span className="must-switch" aria-hidden="true" />
    </button>
  );
}

function ClassSelect({ value, onChange, flag, required }) {
  const missing = required && !value;
  return (
    <>
      <span className="segment-label">
        Class
        {missing && <em>Required</em>}
        {value && flag && <em className="segment-warn">{flag}</em>}
      </span>
      <div className={`class-grid ${missing ? 'class-grid--missing' : ''} ${value && flag ? 'class-grid--check' : ''}`} role="group" aria-label="Class">
        {TRAVEL_CLASSES.map((option) => (
          <button
            key={option}
            type="button"
            className="class-option"
            aria-pressed={value === option}
            onClick={() => onChange(value === option ? '' : option)}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  );
}

// Runs only when tapped, since each lookup sends the PNR to an outside service
function PnrLookup({ pnr, lookup, onFetch }) {
  if (lookup?.state === 'done') {
    return (
      <div className="pnr-lookup" role="status">
        {lookup.status && <p className="pnr-status">{lookup.status}</p>}
        <p className="pnr-note">From an unofficial source, so please check it.</p>
      </div>
    );
  }

  const loading = lookup?.state === 'loading';
  return (
    <div className="pnr-lookup">
      <button type="button" className="pnr-fetch" disabled={loading || !isValidPnr(pnr)} onClick={onFetch}>
        {loading && <span className="spinner" aria-hidden="true" />}
        {loading ? 'Fetching details' : lookup?.state === 'error' ? 'Try again' : 'Fetch details from PNR'}
      </button>
      {!isValidPnr(pnr) && <p className="pnr-note">Needs a 10-digit PNR.</p>}
      {lookup?.state === 'error' && (
        <p className="pnr-error" role="alert">
          {lookup.message}{' '}
          <a href={confirmTktUrl(pnr)} target="_blank" rel="noopener noreferrer">Check on ConfirmTkt</a>
        </p>
      )}
    </div>
  );
}

// Every screen shows a record's fields in this one order: the PNR first, since it can fill
// the rest, then the order of the exported sheet
const RECORD_FIELDS = [
  { label: 'PNR Number', field: 'pnr', mono: true, wide: true, numeric: true, hint: '10 digits' },
  { label: 'Train Number', field: 'train', mono: true, numeric: true, hint: 'e.g. 12105' },
  { label: 'Date', field: 'date', mono: true, date: true },
  { label: 'Passenger Name', field: 'name', wide: true, hint: 'As on the ticket' },
  { label: 'Mobile', field: 'mobile', mono: true, wide: true, tel: true, optional: true, hint: 'Optional, 10 digits' },
  { label: 'Class', field: 'travelClass', picker: true },
  { label: 'No. of Berth', field: 'noOfBerth', numeric: true, hint: 'e.g. 2' },
  { label: 'Destination', field: 'destination', hint: 'e.g. CSMT-NGP' },
  // Request From is the official's position; Initial is the person who asked. Both optional.
  { label: 'Request From', field: 'requestFrom', optional: true, hint: 'e.g. Secy CR' },
  { label: 'Initial', field: 'requestInitial', optional: true, hint: 'e.g. J' },
];

const MANDATORY_FIELDS = Object.fromEntries(
  RECORD_FIELDS.filter(({ optional }) => !optional).map(({ field, label }) => [field, label])
);

const OFFICE_MOBILE = '+91-8828110017';

const EMPTY_FORM = {
  train: '',
  date: '',
  name: '',
  mobile: '',
  pnr: '',
  travelClass: '',
  noOfBerth: '',
  destination: '',
  requestFrom: '',
  requestInitial: '',
  priority: ''
};

const isBlank = (value) => !String(value ?? '').trim();

// "Secy CR · J": the position and the initial of who asked, whichever are given
const requestLabel = ({ requestFrom, requestInitial }) => [requestFrom, requestInitial].filter(Boolean).join(' · ');

// A date the picker can't show, such as "30 Nov", stays as text so it isn't lost
const isPickerDate = (date) => !date || /^\d{2}\/\d{2}\/\d{4}$/.test(date);

function FieldCell({ spec, item, index, showRequired, onEdit }) {
  const { label, field, wide, mono, numeric, tel, optional, hint, date } = spec;
  const value = item[field] ?? '';
  const missing = showRequired && !optional && isBlank(value);
  const flag = !isBlank(value) && item.flags?.[field];
  const inputProps = {
    name: field,
    className: mono ? 'mono' : '',
    'aria-required': !optional,
    'aria-invalid': missing || undefined,
  };
  return (
    <label className={`cell ${wide ? 'cell--wide' : ''} ${missing ? 'cell--missing' : flag ? 'cell--check' : ''}`} style={{ '--i': index }}>
      <span className="cell-label">{label}{missing && <em>Required</em>}</span>
      {date && isPickerDate(value) ? (
        <input {...inputProps} type="date" value={toPickerDate(value)} onChange={(e) => onEdit(field, normalizeDate(e.target.value))} />
      ) : (
        <input
          {...inputProps}
          type="text"
          inputMode={tel ? 'tel' : numeric ? 'numeric' : undefined}
          placeholder={hint}
          value={value}
          onChange={(e) => onEdit(field, e.target.value)}
        />
      )}
      {flag && <span className="cell-note">{flag}</span>}
    </label>
  );
}

// The PNR and its lookup, then the details, with Class and No. of Berth together as they export
function RecordFields({ item, onEdit, onFetch, showRequired }) {
  const pickerAt = RECORD_FIELDS.findIndex(({ picker }) => picker);
  const cell = (spec, index) => (
    <FieldCell key={spec.field} spec={spec} item={item} index={index} showRequired={showRequired} onEdit={onEdit} />
  );
  return (
    <>
      <div className="cell-grid">{cell(RECORD_FIELDS[0], 0)}</div>
      <PnrLookup pnr={item.pnr} lookup={item.lookup} onFetch={onFetch} />
      <div className="cell-grid">{RECORD_FIELDS.slice(1, pickerAt).map((spec, i) => cell(spec, i + 1))}</div>
      <ClassSelect
        required={showRequired}
        value={item.travelClass}
        flag={item.flags?.travelClass}
        onChange={(value) => onEdit('travelClass', value)}
      />
      <div className="cell-grid">{RECORD_FIELDS.slice(pickerAt + 1).map((spec, i) => cell(spec, pickerAt + 1 + i))}</div>
    </>
  );
}

// A native dialog handles keyboard focus and the Esc key. It opens with nothing selected,
// so a stray Enter can't fire the PNR lookup.
function EditDialog({ onCancel, children }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    dialogRef.current.showModal();
    dialogRef.current.focus();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="edit-dialog"
      aria-label="Edit record"
      tabIndex={-1}
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div className="ticket">{children}</div>
    </dialog>
  );
}

function App() {
  const [view, setView] = useState('chat'); // 'chat', 'manual', 'dashboard'
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [triedAdd, setTriedAdd] = useState(false); // shows Required on the manual form once Add is pressed
  const [missingTry, setMissingTry] = useState(0); // bumps on each Add with gaps, to move to the first one

  const [records, setRecords] = useState(() => loadRecords()); // everything saved on this device
  const [chatInput, setChatInput] = useState('');
  const [parsedData, setParsedData] = useState(null);
  const [multipleParsed, setMultipleParsed] = useState(null);
  const [parseError, setParseError] = useState('');
  const [scanKey, setScanKey] = useState(0); // bumps when Extract is pressed, replays the scan
  const [printKey, setPrintKey] = useState(0); // bumps when results arrive, replays the ticket
  const [reading, setReading] = useState(false);
  const [readSource, setReadSource] = useState('ai'); // 'ai', or 'rules' when the AI reader was unavailable
  const [missedCount, setMissedCount] = useState(0); // requests the AI left out, added from the rules
  const [editing, setEditing] = useState(null); // a copy of the saved record being edited
  const [leaving, setLeaving] = useState(false);
  const [leavingRow, setLeavingRow] = useState(null); // the one ticket being added on its own
  const [removingIds, setRemovingIds] = useState([]);
  const [reordering, setReordering] = useState(false); // shows the up and down buttons on the list
  const [toast, setToast] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  const composerRef = useRef(null);
  const previewRef = useRef(null);
  const manualRef = useRef(null);
  const skipSave = useRef(false);

  // The main page's working list. Everything else stays in the dashboard.
  const listRecords = records.filter((record) => record.inList);

  useEffect(() => {
    // Records just read from another tab are already saved
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    if (!saveRecords(records)) {
      setToast({ id: Date.now(), text: 'Could not save on this device' });
    }
  }, [records]);

  // Keeps two open tabs from overwriting each other
  useEffect(() => {
    const onStorage = ({ key }) => {
      if (!isRecordsKey(key)) return;
      skipSave.current = true;
      setRecords(loadRecords());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Reordering needs at least two tickets
  useEffect(() => {
    if (listRecords.length < 2) setReordering(false);
  }, [listRecords.length]);

  // Asks the browser not to clear these records when the device runs low on space
  useEffect(() => {
    if (records.length > 0) navigator.storage?.persist?.();
  }, [records.length > 0]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Each screen opens at its top, not wherever the last one was scrolled to
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  // Grow the message box to fit what was pasted, the CSS max-height caps it
  useEffect(() => {
    const box = composerRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight}px`;
  }, [chatInput, view]);

  // Bring the printed ticket into view, it lands below the fold on phones
  useEffect(() => {
    if (printKey > 0 && previewRef.current) {
      previewRef.current.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }, [printKey]);

  // Takes him to the first gap on the manual form
  useEffect(() => {
    if (missingTry === 0) return;
    const first = manualRef.current?.querySelector('.cell--missing input, .class-grid--missing button');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  }, [missingTry]);

  // Confirm the add, then go back up so the next message can be pasted straight away
  const notifyAdded = (count) => {
    setToast({ id: Date.now(), text: count > 1 ? `${count} records added` : 'Record added' });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  // Reads the message while the scan plays, then prints the ticket
  const handleExtract = async () => {
    setParseError('');
    setReading(true);
    setScanKey(k => k + 1);

    const minimumScan = new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : 800));
    const [{ records: results, source, missed }] = await Promise.all([extractRecords(chatInput), minimumScan]);

    setReading(false);
    setPrintKey(k => k + 1);
    setReadSource(source);
    setMissedCount(missed);
    setParsedData(results.length === 1 ? results[0] : null);
    setMultipleParsed(results.length > 1 ? results.map((record, index) => ({ ...record, rowId: index })) : null);
    if (results.length === 0) {
      setParseError('Could not find a ticket request in this message. Please check it, or fill it in manually.');
    }
  };

  // Plays the tear-off before the record is actually added
  const leaveThen = (addRecords) => {
    if (prefersReducedMotion()) {
      addRecords();
      return;
    }
    setLeaving(true);
    setTimeout(() => {
      addRecords();
      setLeaving(false);
    }, 520);
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setChatInput(text);
        setParseError('');
      } else {
        composerRef.current?.focus();
      }
    } catch {
      // Clipboard access denied or unavailable, let them long-press to paste instead
      composerRef.current?.focus();
    }
  };

  const editManualField = (field, value) => {
    setFormData(prev => withEdit(prev, field, value));
  };

  const handleAddRecord = () => {
    if (Object.keys(MANDATORY_FIELDS).some((field) => isBlank(formData[field]))) {
      setTriedAdd(true);
      setMissingTry(n => n + 1);
      return;
    }

    setRecords(prev => addByJourney(prev, [toSavedRecord(formData)]));
    notifyAdded(1);
    setTriedAdd(false);
    setFormData(EMPTY_FORM);
  };

  // The row slides out, then the change lands. Undo puts it back, even mid-slide.
  const removeWithUndo = (id, text, remove, restore) => {
    let undone = false;
    const finish = () => {
      setRemovingIds(prev => prev.filter(removing => removing !== id));
      if (!undone) remove();
    };
    if (prefersReducedMotion()) {
      finish();
    } else {
      setRemovingIds(prev => [...prev, id]);
      setTimeout(finish, 280);
    }
    setToast({
      id: Date.now(),
      text,
      undo: () => {
        undone = true;
        setRemovingIds(prev => prev.filter(removing => removing !== id));
        restore();
      },
    });
  };

  // The main page's list is only a view, so its ✕ hides the record and keeps it in the Dashboard
  const removeFromList = (id) => {
    const setInList = (inList) => setRecords(prev => prev.map(record => record.id === id ? { ...record, inList } : record));
    removeWithUndo(id, 'Removed from the list', () => setInList(false), () => setInList(true));
  };

  const deleteRecord = (id) => {
    const index = records.findIndex(record => record.id === id);
    if (index < 0) return;
    const deleted = records[index];
    removeWithUndo(
      id,
      'Record deleted',
      () => setRecords(prev => prev.filter(record => record.id !== id)),
      () => setRecords(prev => {
        if (prev.some(record => record.id === id)) return prev;
        const restored = [...prev];
        restored.splice(Math.min(index, restored.length), 0, deleted);
        return restored;
      })
    );
  };

  const toggleDone = (id) => {
    setRecords(prev => prev.map(record => record.id === id ? { ...record, done: !record.done } : record));
  };

  const deleteAllRecords = () => {
    if (window.confirm(`Delete all ${records.length} saved records from this device? This cannot be undone.`)) {
      setRecords([]);
    }
  };

  const saveEdit = () => {
    // A list that was in date order stays in date order when a date is corrected
    setRecords(prev => {
      const edited = prev.map(record => record.id === editing.id ? applyEdit(record, editing) : record);
      return isListInJourneyOrder(prev) ? sortListByJourney(edited) : edited;
    });
    setEditing(null);
    setToast({ id: Date.now(), text: 'Record updated' });
  };

  const markExported = (list, kind) => {
    const ids = new Set(list.map(({ id }) => id));
    const exportedAt = new Date().toISOString();
    setRecords(prev => prev.map(record => ids.has(record.id) ? { ...record, exportedAt } : record));
    setToast({ id: Date.now(), text: `${kind} downloaded · ${list.length} record${list.length > 1 ? 's' : ''}` });
  };

  const handleClearForm = () => {
    setFormData(EMPTY_FORM);
    setTriedAdd(false);
  };

  const confirmParsedData = () => {
    if (parsedData) {
      setRecords(prev => addByJourney(prev, [toSavedRecord(parsedData)]));
      setChatInput('');
      setParsedData(null);
      notifyAdded(1);
    }
  };

  const confirmAllParsed = () => {
    if (multipleParsed) {
      const newRecords = multipleParsed.map((record) => toSavedRecord(record));
      setRecords(prev => addByJourney(prev, newRecords));
      setChatInput('');
      setMultipleParsed(null);
      notifyAdded(newRecords.length);
    }
  };

  // Editing a field means someone has looked at it, so its warning goes away.
  // A changed PNR is a different booking, so any lookup result no longer applies.
  const withEdit = (item, field, value) => ({
    ...item,
    [field]: value,
    flags: { ...item.flags, [field]: undefined },
    lookup: field === 'pnr' ? undefined : item.lookup,
  });

  // The ticket may have changed by the time the reply arrives, so it only lands if the PNR still matches
  const fetchDetails = async (pnr, update) => {
    const ifSamePnr = (change) => update((item) => (item?.pnr === pnr ? change(item) : item));
    ifSamePnr((item) => ({ ...item, lookup: { state: 'loading' } }));
    try {
      const details = await fetchPnrDetails(pnr);
      ifSamePnr((item) => ({ ...applyPnrDetails(item, details), lookup: { state: 'done', status: pnrStatusLine(details) } }));
    } catch (error) {
      ifSamePnr((item) => ({ ...item, lookup: { state: 'error', message: pnrErrorMessage(error) } }));
    }
  };

  const updateMultipleParsed = (rowId) => (change) => {
    setMultipleParsed(prev => prev && prev.map(item => item.rowId === rowId ? change(item) : item));
  };

  // Adds one ticket and leaves the others on screen, so the view stays where it is
  const addOneParsed = (rowId) => {
    const add = () => {
      const remaining = multipleParsed.filter((item) => item.rowId !== rowId);
      const added = multipleParsed.find((item) => item.rowId === rowId);
      setRecords(prev => addByJourney(prev, [toSavedRecord(added)]));
      setToast({ id: Date.now(), text: 'Record added' });
      setLeavingRow(null);
      if (remaining.length === 0) {
        setMultipleParsed(null);
        setChatInput('');
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      } else {
        setMultipleParsed(remaining);
      }
    };
    if (prefersReducedMotion()) {
      add();
      return;
    }
    setLeavingRow(rowId);
    setTimeout(add, 520);
  };

  const editMultipleParsedField = (index, field, value) => {
    setMultipleParsed(prev => prev.map((item, i) => i === index ? withEdit(item, field, value) : item));
  };

  const editParsedField = (field, value) => {
    setParsedData(prev => withEdit(prev, field, value));
  };

  const validateRecords = (recordsList) => {
    const errors = [];
    recordsList.forEach((record, idx) => {
      const missing = Object.keys(MANDATORY_FIELDS).filter(f => isBlank(record[f])).map(f => MANDATORY_FIELDS[f]);
      if (missing.length > 0) {
        errors.push(`Record ${idx + 1} (${record.name || 'Unnamed'}): Missing ${missing.join(', ')}`);
      }
    });
    return errors;
  };

  // The MUST column only appears when a ticket on this list needs it
  const hasMust = (list) => list.some((record) => record.priority === 'Must');

  const generateExcel = (list) => {
    if (list.length === 0) {
      alert('Please add at least one record');
      return;
    }
    const errors = validateRecords(list);
    if (errors.length > 0) {
      alert('Please complete all mandatory fields before exporting:\n\n' + errors.join('\n'));
      return;
    }

    const currentDate = new Date().toLocaleDateString('en-GB');

    // Create workbook
    const wb = XLSX.utils.book_new();

    // Prepare data with exact format
    const showMust = hasMust(list);
    const data = [
      ['CENTRAL RAILWAY', '', '', '', '', '', '', '', ...(showMust ? [''] : []), 'C.S.T Mumbai'],
      ["General Manager's Office"],
      [''], // Empty row
      ['ACM R  PCCM OFFICE  CSMT', '', '', '', '', `Date: ${currentDate}`],
      [''], // Empty row
      ['Sr-No', 'TRAIN', 'Date', 'NAME', 'PNR', 'Class/No. of Berth', 'Destination', 'REQUEST FROM', ...(showMust ? ['MUST'] : []), 'MOBILE']
    ];

    // Add records
    list.forEach((record, index) => {
      data.push([
        index + 1,
        record.train,
        record.date,
        record.name,
        record.pnr,
        berthLabel(record),
        record.destination,
        record.requestFrom,
        ...(showMust ? [record.priority] : []),
        record.mobile || ''
      ]);
    });

    // Add footer
    data.push(['']); // Empty row
    data.push(['Pravin Baria', '', '', '', '', '', '', '', '']);
    data.push(['Chief Office Superintendent', '', '', '', '', '', '', '', '']);
    data.push(['GM Secretariat', '', '', '', '', '', '', '', '']);
    data.push([OFFICE_MOBILE, '', '', '', '', '', '', '', '']);

    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(data);

    // Set column widths
    ws['!cols'] = [
      { wch: 8 },  // Sr-No
      { wch: 10 }, // TRAIN
      { wch: 12 }, // Date
      { wch: 20 }, // NAME
      { wch: 15 }, // PNR
      { wch: 18 }, // Class/No. of Berth
      { wch: 15 }, // Destination
      { wch: 18 }, // REQUEST FROM
      ...(showMust ? [{ wch: 8 }] : []), // MUST
      { wch: 32 }, // MOBILE
    ];

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Ticket Records');

    // Generate Excel file
    XLSX.writeFile(wb, `Railway_Ticket_Records_${currentDate.replace(/\//g, '-')}.xlsx`);
    markExported(list, 'Excel');
  };

  // The Emergency Quota statement the office files: A4 landscape, its columns, a black ruled
  // grid, then the signature block
  const generatePDF = async (list) => {
    if (list.length === 0) {
      alert('Please add at least one record');
      return;
    }
    const errors = validateRecords(list);
    if (errors.length > 0) {
      alert('Please complete all mandatory fields before exporting:\n\n' + errors.join('\n'));
      return;
    }

    const doc = new jsPDF('landscape', 'mm', 'a4');
    const marginL = 12;
    const tableWidth = 273; // 297 - 12 - 12

    doc.addImage(await statementTitleImage(tableWidth), 'PNG', marginL, 10, tableWidth, 12);

    const ink = [0, 0, 0];
    doc.autoTable({
      startY: 28,
      head: [STATEMENT_HEAD.map((label) => (label === 'REQ FROM' ? { content: label, colSpan: 2 } : label))],
      body: statementRows(list),
      theme: 'grid',
      tableWidth,
      margin: { left: marginL, right: 12 },
      styles: {
        font: 'helvetica',
        fontStyle: 'bold',
        fontSize: 10,
        textColor: ink,
        lineColor: ink,
        lineWidth: 0.25,
        halign: 'center',
        valign: 'middle',
        cellPadding: { top: 1.6, bottom: 1.6, left: 1, right: 1 },
        minCellHeight: 6,
        overflow: 'linebreak',
      },
      headStyles: { font: 'courier', fontStyle: 'bold', fontSize: 9, fillColor: [255, 255, 255], textColor: ink, minCellHeight: 7 },
      columnStyles: {
        ...Object.fromEntries(STATEMENT_WIDTHS.map((cellWidth, index) => [index, { cellWidth }])),
        9: { cellWidth: STATEMENT_WIDTHS[9], font: 'times', fontStyle: 'normal' }, // REQ FROM: the official's position
      },
      // A long name or position shrinks to stay on one line
      didParseCell: ({ section, column, cell }) => {
        if (section !== 'body') return;
        const room = STATEMENT_WIDTHS[column.index] - 2.5;
        doc.setFont(cell.styles.font, cell.styles.fontStyle);
        doc.setFontSize(cell.styles.fontSize);
        const width = doc.getTextWidth(String(cell.raw ?? ''));
        if (width > room) cell.styles.fontSize = Math.max(5, (cell.styles.fontSize * room) / width);
      },
    });

    // The signature block stays in one piece, on a new page if this one is full
    const blockHeight = 42;
    let blockY = doc.lastAutoTable.finalY + 10;
    if (blockY + blockHeight > 200) {
      doc.addPage();
      blockY = 20;
    }
    const signature = new Image();
    signature.src = '/p_sign.png';
    try {
      await signature.decode();
      doc.addImage(signature, 'PNG', marginL, blockY, 34, 18);
    } catch {
      // Without the image there is still room to sign by hand
    }
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('PRAVIN BARIA', marginL, blockY + 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Chief Office Superintendent', marginL, blockY + 29.5);
    doc.text('GM Secretariat', marginL, blockY + 35);
    doc.text(`Mobile: ${OFFICE_MOBILE}`, marginL, blockY + 40.5);

    const currentDate = new Date().toLocaleDateString('en-GB');
    doc.save(`EQ_Statement_${currentDate.replace(/\//g, '-')}.pdf`);
    markExported(list, 'PDF');
  };

  const mustCount = listRecords.filter((record) => record.priority === 'Must').length;
  const pendingCount = listRecords.filter((record) => !record.done).length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // showFound is off when editing a saved record, since nothing is being read there
  const renderTicket = ({ item, onEdit, onFetch, kicker, action = null, showFound = true, children }) => {
    const found = RECORD_FIELDS.filter(({ field }) => !isBlank(item[field])).length;
    const missing = RECORD_FIELDS.filter(({ field, optional }) => !optional && isBlank(item[field])).length;
    const toCheck = RECORD_FIELDS.filter(({ field }) => item.flags?.[field]).length;
    const summary = missing > 0 ? `${missing} missing` : toCheck > 0 ? `${toCheck} to check` : `All ${found} found`;
    return (
      <>
        <div className="pass">
          <div className="pass-head">
            <span className="pass-kicker">{kicker}</span>
            {action}
            {showFound && (
              <span className={`found ${missing === 0 && toCheck === 0 ? 'found--all' : ''}`}>
                <span className="pips" aria-hidden="true">
                  {RECORD_FIELDS.map((_, i) => (
                    <i key={i} className={i < found ? 'on' : ''} style={{ '--p': i }} />
                  ))}
                </span>
                {summary}
              </span>
            )}
          </div>
          <TicketRoute destination={item.destination} />
        </div>
        <div className="ticket-body">
          <div className="perf" aria-hidden="true" />
          <RecordFields item={item} onEdit={onEdit} onFetch={onFetch} showRequired />
          <MustToggle value={item.priority} onChange={(value) => onEdit('priority', value)} />
          {children}
        </div>
      </>
    );
  };

  // The list exports in the order shown: by journey date unless it was reordered by hand
  const inDateOrder = isListInJourneyOrder(records);

  const RecordsSection = () => (
    <div className="rec-section">
      <div className="rec-head">
        <h2>Records <span className="rec-count">{listRecords.length}</span></h2>
        <div className="rec-head-actions">
          {!inDateOrder && (
            <button className="link-danger" onClick={() => setRecords(prev => sortListByJourney(prev))}>
              Sort by date
            </button>
          )}
          {reordering ? (
            <button className="link-danger link-strong" onClick={() => setReordering(false)}>Done</button>
          ) : (
            <>
              {listRecords.length > 1 && (
                <button className="link-danger" onClick={() => setReordering(true)}>Reorder</button>
              )}
              <button
                className="link-danger"
                onClick={() => {
                  if (window.confirm('Clear this list? The records stay saved in the Dashboard.')) {
                    setRecords(prev => prev.map(record => ({ ...record, inList: false })));
                  }
                }}
              >
                Clear all
              </button>
            </>
          )}
        </div>
      </div>
      {(reordering || !inDateOrder) && (
        <p className="rec-order-note">
          {reordering ? 'Move tickets up or down. Excel and PDF follow this order.' : 'Not in date order. Excel and PDF follow the order shown.'}
        </p>
      )}
      <div className="rec-list">
        {listRecords.map((record, idx) => {
          const [from, to] = splitRoute(record.destination);
          return (
            <div key={record.id} className={`stub ${removingIds.includes(record.id) ? 'stub--out' : ''}`}>
              <span className="stub-num">{idx + 1}</span>
              <div className="stub-body">
                <p className="stub-route">{from} <i>→</i> {to}<span className="stub-train">{record.train}</span></p>
                <p className="stub-name">{record.name} · <span className="nowrap">{berthLabel(record)}</span></p>
                <p className="stub-meta">PNR {record.pnr} · {record.date}</p>
                {record.mobile && <p className="stub-meta">Mobile {record.mobile}</p>}
                <div className="rec-tags">
                  {(record.requestFrom || record.requestInitial) && <span className="tag">{requestLabel(record)}</span>}
                  {record.priority && <span className="tag tag--must">{record.priority}</span>}
                </div>
              </div>
              {reordering ? (
                <div className="stub-actions">
                  <button
                    className="stub-edit"
                    onClick={() => setRecords(prev => moveInList(prev, record.id, -1))}
                    disabled={idx === 0}
                    aria-label={`Move record ${idx + 1} up`}
                  >
                    <ChevronIcon up />
                  </button>
                  <button
                    className="stub-edit"
                    onClick={() => setRecords(prev => moveInList(prev, record.id, 1))}
                    disabled={idx === listRecords.length - 1}
                    aria-label={`Move record ${idx + 1} down`}
                  >
                    <ChevronIcon />
                  </button>
                </div>
              ) : (
                <div className="stub-actions">
                  <button className="stub-edit" onClick={() => setEditing(record)} aria-label={`Edit record ${idx + 1}`}>
                    <PencilIcon />
                  </button>
                  <button className="stub-del" onClick={() => removeFromList(record.id)} aria-label={`Remove record ${idx + 1} from the list`}>
                    <CloseIcon />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="app">
      <div className="page-bg" aria-hidden="true"><span /><span /><span /></div>

      <header className={`topbar ${scrolled ? 'topbar--scrolled' : ''}`}>
        <button className="brand" onClick={() => setView('chat')}>
          <img src="/rail-babu-logo.svg" className="brand-logo" alt="" />
          <span className="brand-name">Rail Babu</span>
        </button>
        <div className="topbar-end">
          <div className="user-id">
            <span className="user-name">Pravin Baria</span>
            <span className="user-role">Chief Office Superintendent · PCCM, CSMT</span>
          </div>
          <button className="nav-dash" aria-current={view === 'dashboard' ? 'page' : undefined} onClick={() => setView('dashboard')}>
            Dashboard
            {records.length > 0 && <b>{records.length}</b>}
          </button>
        </div>
      </header>

      {toast && (
        <div key={toast.id} className={`toast ${toast.undo ? 'toast--undo' : ''}`} role="status" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setToast(null); }}>
          <span className="toast-check" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 13l5 5L20 7" />
            </svg>
          </span>
          {toast.text}
          {toast.undo && (
            <button type="button" className="toast-undo" onClick={() => { toast.undo(); setToast(null); }}>Undo</button>
          )}
        </div>
      )}

      {editing && (
        <EditDialog onCancel={() => setEditing(null)}>
          {renderTicket({
            item: editing,
            onEdit: (field, value) => setEditing(prev => withEdit(prev, field, value)),
            onFetch: () => fetchDetails(editing.pnr, setEditing),
            kicker: 'Edit record',
            showFound: false,
            action: (
              <button type="button" className="pass-close" onClick={() => setEditing(null)} aria-label="Close without saving">
                <CloseIcon />
              </button>
            ),
            children: (
              <div className="form-actions">
                <button className="btn-primary" onClick={saveEdit}>Save changes</button>
                <button className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              </div>
            ),
          })}
        </EditDialog>
      )}

      <main className="app-main">
        {view === 'chat' && (
          <>
            <section className="hero">
              <div className="intro">
                <p className="greet in">{greeting}, Pravin</p>
                <h1 className="title">
                  {'How Can I Help You Today'.split(' ').map((word, i) => (
                    <Fragment key={word}>
                      <span className="word"><span style={{ '--w': i }}>{word}</span></span>{' '}
                    </Fragment>
                  ))}
                </h1>
              </div>
              <TrainScene />
            </section>

            <div className="sheet">

              <div className={`composer-shell in ${reading ? 'is-reading' : ''}`} style={{ '--d': 2 }}>
                <div className="composer-inner">
                  <textarea
                    ref={composerRef}
                    className="composer"
                    rows={1}
                    value={chatInput}
                    onChange={(e) => { setChatInput(e.target.value); setParseError(''); }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && chatInput.trim() && !reading) handleExtract();
                    }}
                    aria-label="Booking request message"
                    placeholder="Paste a WhatsApp request, one or many at once"
                  />
                  {scanKey > 0 && <span key={scanKey} className="scan" aria-hidden="true" />}
                  <DetectChips text={chatInput} />
                  <div className="composer-tools">
                    {chatInput ? (
                      <button className="tool" onClick={() => { setChatInput(''); setParseError(''); composerRef.current?.focus(); }}>
                        <CloseIcon /> Clear
                      </button>
                    ) : (
                      <button className="tool tool--paste" onClick={pasteFromClipboard}>
                        <ClipboardIcon /> Paste
                      </button>
                    )}
                    <button className="tool" onClick={() => setView('manual')}>
                      <PencilIcon /> Fill manually
                    </button>
                    <button
                      className={`send ${reading ? 'is-busy' : chatInput.trim() ? 'is-ready' : ''}`}
                      disabled={reading || !chatInput.trim()}
                      onClick={handleExtract}
                      aria-label={reading ? 'Reading message' : 'Extract details'}
                    >
                      {reading ? <span className="spinner" aria-hidden="true" /> : <ArrowUpIcon />}
                    </button>
                  </div>
                </div>
              </div>

              {parseError && <p key={printKey} className="parse-err" role="alert">{parseError}</p>}

              {readSource === 'rules' && (parsedData || multipleParsed) && (
                <p className="parse-note" role="status">AI reader is unavailable, so the basic reader was used. Please check every field.</p>
              )}

              {missedCount > 0 && (parsedData || multipleParsed) && (
                <p className="parse-note" role="status">
                  The AI reader missed {missedCount} request{missedCount > 1 ? 's' : ''}. {missedCount > 1 ? 'They were' : 'It was'} added from the basic reader, so please check {missedCount > 1 ? 'them' : 'it'}.
                </p>
              )}

              {parsedData && (
                <div className={`ticket ticket--print ${leaving ? 'ticket--leaving' : ''}`} key={printKey} ref={previewRef}>
                  {renderTicket({
                    item: parsedData,
                    onEdit: editParsedField,
                    onFetch: () => fetchDetails(parsedData.pnr, setParsedData),
                    kicker: 'Check details',
                    children: (
                      <div className="form-actions">
                        <button className="btn-primary" onClick={() => leaveThen(confirmParsedData)}>Confirm &amp; add</button>
                        <button className="btn-ghost" onClick={() => setParsedData(null)}>Cancel</button>
                      </div>
                    ),
                  })}
                </div>
              )}

              {multipleParsed && (
                <div className="multi" key={printKey} ref={previewRef}>
                  <div className="multi-head">
                    <h2>{multipleParsed.length} record{multipleParsed.length > 1 ? 's' : ''} to add</h2>
                    <p>{multipleParsed.length > 1 ? 'Add them one at a time, or all together.' : 'Check this last ticket, then add it.'}</p>
                  </div>

                  {multipleParsed.map((item, idx) => (
                    <div key={item.rowId} className={`ticket ticket--print ${leaving || leavingRow === item.rowId ? 'ticket--leaving' : ''}`} style={{ '--t': idx }}>
                      {renderTicket({
                        item,
                        onEdit: (field, value) => editMultipleParsedField(idx, field, value),
                        onFetch: () => fetchDetails(item.pnr, updateMultipleParsed(item.rowId)),
                        kicker: `Record ${idx + 1}`,
                        action: (
                          <button
                            className="pass-remove"
                            onClick={() => {
                              const updated = multipleParsed.filter((_, i) => i !== idx);
                              updated.length === 0 ? setMultipleParsed(null) : setMultipleParsed(updated);
                            }}
                          >
                            Remove
                          </button>
                        ),
                        children: (
                          <div className="form-actions">
                            <button className="btn-add-one" onClick={() => addOneParsed(item.rowId)} disabled={leavingRow !== null}>
                              Add this record
                            </button>
                          </div>
                        ),
                      })}
                    </div>
                  ))}

                  <div className="form-actions">
                    {multipleParsed.length > 1 && (
                      <button className="btn-primary" onClick={() => leaveThen(confirmAllParsed)}>Add all {multipleParsed.length} records</button>
                    )}
                    <button className="btn-ghost btn-ghost--page" onClick={() => setMultipleParsed(null)}>Cancel</button>
                  </div>
                </div>
              )}

              {listRecords.length > 0 ? (
                <>
                  <div className="stats in" style={{ '--d': 4 }}>
                    <div className="stat"><b key={listRecords.length}>{listRecords.length}</b><span>Total records</span></div>
                    <div className="stat"><b key={pendingCount}>{pendingCount}</b><span>Pending</span></div>
                    <div className="stat"><b key={mustCount}>{mustCount}</b><span>Importance: Must</span></div>
                  </div>
                  {RecordsSection()}
                </>
              ) : (
                <p className="stats-note in" style={{ '--d': 4 }}>Your records will line up here, ready for Excel and PDF.</p>
              )}
            </div>
          </>
        )}

        {view === 'manual' && (
          <div className="sheet sheet--slide">
            <section className="intro intro--row">
              <button className="btn-back" onClick={() => setView('chat')} aria-label="Back to AI Assist"><BackIcon /></button>
              <div>
                <h1 className="title title--sm">Manual entry</h1>
                <p className="greet">Fetch the details from a PNR, or fill them in yourself.</p>
              </div>
            </section>

            <div className="card" ref={manualRef}>
              <RecordFields
                item={formData}
                onEdit={editManualField}
                onFetch={() => fetchDetails(formData.pnr, setFormData)}
                showRequired={triedAdd}
              />
              <MustToggle value={formData.priority} onChange={(value) => editManualField('priority', value)} />
              {triedAdd && Object.keys(MANDATORY_FIELDS).some((field) => isBlank(formData[field])) && (
                <p key={missingTry} className="parse-err" role="alert">
                  Fill in the fields marked Required. Only Request From can be left blank.
                </p>
              )}
              <div className="form-actions">
                <button className="btn-primary" onClick={handleAddRecord}>Add record</button>
                <button className="btn-ghost" onClick={handleClearForm}>Clear</button>
              </div>
            </div>

            {listRecords.length > 0 && RecordsSection()}
          </div>
        )}

        {view === 'dashboard' && (
          <Dashboard
            records={records}
            removingIds={removingIds}
            onBack={() => setView('chat')}
            onToggleDone={toggleDone}
            onEdit={setEditing}
            onDelete={deleteRecord}
            onDeleteAll={deleteAllRecords}
            onExcel={generateExcel}
            onPDF={generatePDF}
          />
        )}
      </main>

      {view !== 'dashboard' && listRecords.length > 0 && (
        <div className="action-bar">
          <div className="action-bar-inner">
            <div className="action-meta">
              <span key={listRecords.length} className="action-count">{listRecords.length}</span>
              <span className="action-label">record{listRecords.length > 1 ? 's' : ''}</span>
            </div>
            <div className="action-btns">
              <button className="btn-excel" onClick={() => generateExcel(listRecords)}>Excel</button>
              <button className="btn-pdf" onClick={() => generatePDF(listRecords)}>PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
