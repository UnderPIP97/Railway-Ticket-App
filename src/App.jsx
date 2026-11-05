import { Fragment, useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import TrainScene from './Scene.jsx';
import Dashboard from './Dashboard.jsx';
import { DetectChips, TypedHint } from './ComposerParts.jsx';
import { extractRecords } from './extract.js';
import { TRAVEL_CLASSES, berthLabel } from './classes.js';
import { applyEdit, isRecordsKey, loadRecords, normalizeDate, saveRecords, toPickerDate, toSavedRecord } from './history.js';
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

// A native dialog handles keyboard focus and the Esc key
function EditDialog({ onCancel, children }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    dialogRef.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="edit-dialog"
      aria-label="Edit record"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
    >
      <div className="ticket">{children}</div>
    </dialog>
  );
}

function App() {
  const [view, setView] = useState('chat'); // 'chat', 'manual', 'dashboard'
  const [formData, setFormData] = useState({
    train: '',
    date: '',
    name: '',
    pnr: '',
    travelClass: '',
    noOfBerth: '',
    destination: '',
    requestFrom: '',
    priority: ''
  });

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
  const [toast, setToast] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  const composerRef = useRef(null);
  const previewRef = useRef(null);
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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => withEdit(prev, name, value));
  };

  const handleAddRecord = () => {
    // Validate required fields
    if (!formData.train || !formData.date || !formData.name || !formData.pnr ||
        !formData.travelClass || !formData.noOfBerth || !formData.destination) {
      alert('Please fill all required fields. Only Request From can be left blank.');
      return;
    }

    setRecords(prev => [...prev, toSavedRecord(formData)]);
    notifyAdded(1);

    // Clear form
    setFormData({
      train: '',
      date: '',
      name: '',
      pnr: '',
      travelClass: '',
      noOfBerth: '',
      destination: '',
      requestFrom: '',
      priority: ''
    });
  };

  const handleDeleteRecord = (id) => {
    const remove = () => setRecords(prev => prev.filter(record => record.id !== id));
    if (prefersReducedMotion()) {
      remove();
      return;
    }
    setRemovingIds(prev => [...prev, id]);
    setTimeout(remove, 280);
  };

  const toggleDone = (id) => {
    setRecords(prev => prev.map(record => record.id === id ? { ...record, done: !record.done } : record));
  };

  const confirmDelete = (id) => {
    if (window.confirm('Delete this record? This cannot be undone.')) handleDeleteRecord(id);
  };

  const deleteAllRecords = () => {
    if (window.confirm(`Delete all ${records.length} saved records from this device? This cannot be undone.`)) {
      setRecords([]);
    }
  };

  const saveEdit = () => {
    setRecords(prev => prev.map(record => record.id === editing.id ? applyEdit(record, editing) : record));
    setEditing(null);
    setToast({ id: Date.now(), text: 'Record updated' });
  };

  const markExported = (list) => {
    const ids = new Set(list.map(({ id }) => id));
    const exportedAt = new Date().toISOString();
    setRecords(prev => prev.map(record => ids.has(record.id) ? { ...record, exportedAt } : record));
  };

  const handleClearForm = () => {
    setFormData({
      train: '',
      date: '',
      name: '',
      pnr: '',
      travelClass: '',
      noOfBerth: '',
      destination: '',
      requestFrom: '',
      priority: ''
    });
  };

  const confirmParsedData = () => {
    if (parsedData) {
      setRecords(prev => [...prev, toSavedRecord(parsedData)]);
      setChatInput('');
      setParsedData(null);
      notifyAdded(1);
    }
  };

  const confirmAllParsed = () => {
    if (multipleParsed) {
      const newRecords = multipleParsed.map((record) => toSavedRecord(record));
      setRecords(prev => [...prev, ...newRecords]);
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

  // The form's date picker holds 2026-11-30. Lookups compare and fill 30/11/2026.
  const updateManualForm = (change) => {
    setFormData((prev) => {
      const updated = change({ ...prev, date: normalizeDate(prev.date) });
      return { ...updated, date: toPickerDate(updated.date) };
    });
  };

  const updateMultipleParsed = (rowId) => (change) => {
    setMultipleParsed(prev => prev && prev.map(item => item.rowId === rowId ? change(item) : item));
  };

  // Adds one ticket and leaves the others on screen, so the view stays where it is
  const addOneParsed = (rowId) => {
    const add = () => {
      const remaining = multipleParsed.filter((item) => item.rowId !== rowId);
      const added = multipleParsed.find((item) => item.rowId === rowId);
      setRecords(prev => [...prev, toSavedRecord(added)]);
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

  const MANDATORY_FIELDS = {
    train: 'Train Number',
    date: 'Date',
    name: 'Passenger Name',
    pnr: 'PNR Number',
    travelClass: 'Class',
    noOfBerth: 'No. of Berth',
    destination: 'Destination',
  };

  const validateRecords = (recordsList) => {
    const errors = [];
    recordsList.forEach((record, idx) => {
      const missing = Object.keys(MANDATORY_FIELDS).filter(f => !record[f] || record[f].trim() === '').map(f => MANDATORY_FIELDS[f]);
      if (missing.length > 0) {
        errors.push(`Record ${idx + 1} (${record.name || 'Unnamed'}): Missing ${missing.join(', ')}`);
      }
    });
    return errors;
  };

  // The IMP column only appears when a ticket on this list needs it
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
    const showImp = hasMust(list);
    const data = [
      ['CENTRAL RAILWAY', '', '', '', '', '', '', ...(showImp ? [''] : []), 'C.S.T Mumbai'],
      ["General Manager's Office"],
      [''], // Empty row
      ['ACM R  PCCM OFFICE  CSMT', '', '', '', '', `Date: ${currentDate}`],
      [''], // Empty row
      ['Sr-No', 'TRAIN', 'Date', 'NAME', 'PNR', 'Class/No. of Berth', 'Destination', 'REQUEST FROM', ...(showImp ? ['IMP'] : [])]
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
        ...(showImp ? [record.priority] : [])
      ]);
    });

    // Add footer
    data.push(['']); // Empty row
    data.push(['Pravin Baria', '', '', '', '', '', '', '', '']);
    data.push(['Chief Office Superintendent', '', '', '', '', '', '', '', '']);
    data.push(['GM Secretariat', '', '', '', '', '', '', '', '']);
    data.push(['+91-8828110017', '', '', '', '', '', '', '', '']);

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
      ...(showImp ? [{ wch: 8 }] : []) // IMP
    ];

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Ticket Records');

    // Generate Excel file
    XLSX.writeFile(wb, `Railway_Ticket_Records_${currentDate.replace(/\//g, '-')}.xlsx`);
    markExported(list);
  };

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

    const currentDate = new Date().toLocaleDateString('en-GB');

    // ── Canvas: A4 LANDSCAPE, margins 20mm L/R, 25mm top, 30mm bottom ──
    const doc = new jsPDF('landscape', 'mm', 'a4');
    const pageW   = 297;
    const pageH   = 210;
    const marginL = 20;
    const marginR = pageW - 20;   // 277mm
    const marginT = 25;

    // ── Off-white background ──────────────────────────────────────────
    doc.setFillColor(252, 250, 245);
    doc.rect(0, 0, pageW, pageH, 'F');

    // ── LOGO – perfectly centered ─────────────────────────────────────
    const logoSize = 22;
    const logoX    = (pageW - logoSize) / 2;
    const logoY    = marginT;

    try {
      const logoImg = new Image();
      logoImg.src   = '/indian-railways-logo.jpg';
      await new Promise((resolve, reject) => {
        logoImg.onload  = resolve;
        logoImg.onerror = reject;
      });
      doc.addImage(logoImg, 'JPEG', logoX, logoY, logoSize, logoSize);
    } catch (e) {
      // fallback circle if logo missing
      doc.setDrawColor(180, 0, 0);
      doc.setLineWidth(0.5);
      doc.circle(pageW / 2, logoY + logoSize / 2, logoSize / 2);
    }

    // ── HEADER TEXT ───────────────────────────────────────────────────
    const headerTextY = logoY + 4;   // vertically centred with logo

    // Left block
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 30, 30);
    doc.text('ACM(RES)', marginL, headerTextY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    doc.text('PCCM OFFICE, CSMT', marginL, headerTextY + 6);

    // Right block (right-justified to right margin)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    doc.text("General Manager's Office.", marginR, headerTextY,      { align: 'right' });
    doc.text('C.S.T Mumbai - 400 001.',   marginR, headerTextY + 6,  { align: 'right' });
    doc.text(`Date: ${currentDate}`,       marginR, headerTextY + 12, { align: 'right' });

    // ── DIVIDER LINE ──────────────────────────────────────────────────
    const dividerY = logoY + logoSize + 6;
    doc.setDrawColor(200, 195, 185);
    doc.setLineWidth(0.4);
    doc.line(marginL, dividerY, marginR, dividerY);

    // ── "To Respected Sir," line above table ──────────────────────────
    const toLineY = dividerY + 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text('To Respected Sir,', marginL, toLineY);

    // ── TABLE – starts below "To Respected Sir," ─────────────────────
    const tableStartY = toLineY + 8;

    const showImp = hasMust(list);
    const tableData = list.map((r, i) => [
      i + 1,
      r.train,
      r.date,
      r.name,
      r.pnr,
      berthLabel(r),
      r.destination,
      r.requestFrom,
      ...(showImp ? [r.priority] : [])
    ]);

    doc.autoTable({
      startY: tableStartY,
      head: [['Sr-No', 'TRAIN', 'Date', 'NAME', 'PNR', 'Class/No. of Berth', 'Destination', 'Request From', ...(showImp ? ['IMP'] : [])]],
      body: tableData,
      theme: 'grid',
      tableWidth: 257, // full usable width: 297 - 20L - 20R = 257mm
      styles: {
        font:          'helvetica',
        fontSize:      10,
        cellPadding:   { top: 3, bottom: 3, left: 4, right: 4 },
        minCellHeight: 8,
        lineColor:     [210, 205, 195],
        lineWidth:     0.5,
        textColor:     [30, 30, 30],
        fillColor:     [252, 250, 245],
        overflow:      'linebreak',
      },
      headStyles: {
        fillColor:  [45, 41, 38],
        textColor:  [255, 255, 255],
        fontStyle:  'bold',
        fontSize:   10,
        halign:     'center',
        valign:     'middle',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 19  },  // Sr-No
        1: { halign: 'center', cellWidth: 20  },  // TRAIN
        2: { halign: 'center', cellWidth: 28  },  // Date
        3: { halign: 'left',   cellWidth: showImp ? 44 : 53 },  // NAME
        4: { halign: 'center', cellWidth: 32  },  // PNR
        5: { halign: 'center', cellWidth: 26  },  // Class/No. of Berth
        6: { halign: 'left',   cellWidth: 28  },  // Destination
        7: { halign: 'left',   cellWidth: showImp ? 40 : 51 },  // Request From
        ...(showImp ? { 8: { halign: 'center', cellWidth: 20 } } : {}),  // IMP
        // Total either way: 19+20+28+32+26+28 = 153mm, plus 104mm across NAME, Request From and IMP = 257mm
      },
      alternateRowStyles: {
        fillColor: [246, 244, 238],
      },
      margin: { left: marginL, right: 20 },
    });

    // ── FOOTER – 40mm gap after table ────────────────────────────────
    const tableEndY  = doc.lastAutoTable.finalY;
    const footerY    = tableEndY + 20;   // 40mm white space

    // Left signature block with signature image above PRAVIN BARIA
    try {
      const signImg = new Image();
      signImg.src = '/p_sign.png';
      await new Promise((resolve, reject) => {
        signImg.onload  = resolve;
        signImg.onerror = reject;
      });
      // Place signature image - left aligned
      const sigW = 40;
      const sigH = 15;
      doc.addImage(signImg, 'PNG', marginL, footerY - 5, sigW, sigH);
    } catch (e) {
      // fallback text if image missing
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(120, 120, 120);
      doc.text('(Signature)', marginL, footerY);
    }

    // Name and details under signature (left side)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text('PRAVIN BARIA', marginL, footerY + 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    doc.text('Chief Office Superintendent', marginL, footerY + 22);
    doc.text('GM Secretariat',              marginL, footerY + 28);
    doc.text('+91-8828110017',              marginL, footerY + 34);

    // Right side - SECRETARY CR
    const sigX = marginR;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text('SECRETARY CR', sigX, footerY + 16, { align: 'right' });

    // ── SAVE ──────────────────────────────────────────────────────────
    doc.save(`ACM_RES_Ticket_Records_${currentDate.replace(/\//g, '-')}.pdf`);
    markExported(list);
  };

  // ── Reusable field list for previews ──────────────────────────────
  const PREVIEW_FIELDS = [
    { label: 'Passenger Name', field: 'name', wide: true },
    { label: 'Train Number', field: 'train', mono: true },
    { label: 'Date', field: 'date', mono: true },
    { label: 'PNR Number', field: 'pnr', mono: true },
    { label: 'Class', field: 'travelClass', picker: true },
    { label: 'No. of Berth', field: 'noOfBerth' },
    { label: 'Destination', field: 'destination' },
    { label: 'Request From', field: 'requestFrom', optional: true },
  ];

  const mustCount = listRecords.filter((record) => record.priority === 'Must').length;
  const pendingCount = listRecords.filter((record) => !record.done).length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const renderTicket = (item, onEdit, onFetch, kicker, action, children) => {
    const found = PREVIEW_FIELDS.filter(({ field }) => item[field]).length;
    const missing = PREVIEW_FIELDS.filter(({ field, optional }) => !optional && !item[field]).length;
    const toCheck = PREVIEW_FIELDS.filter(({ field }) => item.flags?.[field]).length;
    const summary = missing > 0 ? `${missing} missing` : toCheck > 0 ? `${toCheck} to check` : `All ${found} found`;
    return (
      <>
        <div className="pass">
          <div className="pass-head">
            <span className="pass-kicker">{kicker}</span>
            {action}
            <span className={`found ${missing === 0 && toCheck === 0 ? 'found--all' : ''}`}>
              <span className="pips" aria-hidden="true">
                {PREVIEW_FIELDS.map((_, i) => (
                  <i key={i} className={i < found ? 'on' : ''} style={{ '--p': i }} />
                ))}
              </span>
              {summary}
            </span>
          </div>
          <TicketRoute destination={item.destination} />
        </div>
        <div className="ticket-body">
          <div className="perf" aria-hidden="true" />
          <PnrLookup pnr={item.pnr} lookup={item.lookup} onFetch={onFetch} />
          <div className="cell-grid">
            {PREVIEW_FIELDS.filter(({ picker }) => !picker).map(({ label, field, wide, mono, optional }, i) => (
              <label
                key={field}
                className={`cell ${wide ? 'cell--wide' : ''} ${!item[field] && !optional ? 'cell--missing' : item.flags?.[field] ? 'cell--check' : ''}`}
                style={{ '--i': i }}
              >
                <span className="cell-label">{label}{!item[field] && !optional && <em>Required</em>}</span>
                <input
                  type="text"
                  className={mono ? 'mono' : ''}
                  value={item[field]}
                  onChange={(e) => onEdit(field, e.target.value)}
                />
                {item[field] && item.flags?.[field] && <span className="cell-note">{item.flags[field]}</span>}
              </label>
            ))}
          </div>
          <ClassSelect required value={item.travelClass} flag={item.flags?.travelClass} onChange={(value) => onEdit('travelClass', value)} />
          <MustToggle value={item.priority} onChange={(value) => onEdit('priority', value)} />
          {children}
        </div>
      </>
    );
  };

  const RecordsSection = () => (
    <div className="rec-section">
      <div className="rec-head">
        <h2>Records <span className="rec-count">{listRecords.length}</span></h2>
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
      </div>
      <div className="rec-list">
        {listRecords.map((record, idx) => {
          const [from, to] = splitRoute(record.destination);
          return (
            <div key={record.id} className={`stub ${removingIds.includes(record.id) ? 'stub--out' : ''}`}>
              <span className="stub-num">{idx + 1}</span>
              <div className="stub-body">
                <p className="stub-route">{from} <i>→</i> {to}<span className="stub-train">{record.train}</span></p>
                <p className="stub-name">{record.name} · {berthLabel(record)}</p>
                <p className="stub-meta">PNR {record.pnr} · {record.date}</p>
                <div className="rec-tags">
                  {record.requestFrom && <span className="tag">{record.requestFrom}</span>}
                  {record.priority && <span className="tag tag--must">{record.priority}</span>}
                </div>
              </div>
              <div className="stub-actions">
                <button className="stub-edit" onClick={() => setEditing(record)} aria-label={`Edit record ${idx + 1}`}>
                  <PencilIcon />
                </button>
                <button className="stub-del" onClick={() => handleDeleteRecord(record.id)} aria-label={`Remove record ${idx + 1}`}>✕</button>
              </div>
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
        <div key={toast.id} className="toast" role="status" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setToast(null); }}>
          <span className="toast-check" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 13l5 5L20 7" />
            </svg>
          </span>
          {toast.text}
        </div>
      )}

      {editing && (
        <EditDialog onCancel={() => setEditing(null)}>
          {renderTicket(
            editing,
            (field, value) => setEditing(prev => withEdit(prev, field, value)),
            () => fetchDetails(editing.pnr, setEditing),
            'Edit record',
            null,
            <div className="form-actions">
              <button className="btn-primary" onClick={saveEdit}>Save changes</button>
              <button className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          )}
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
                  />
                  {!chatInput && <TypedHint />}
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
                  {renderTicket(parsedData, editParsedField, () => fetchDetails(parsedData.pnr, setParsedData), 'Check details', null, (
                    <div className="form-actions">
                      <button className="btn-primary" onClick={() => leaveThen(confirmParsedData)}>Confirm &amp; add</button>
                      <button className="btn-ghost" onClick={() => setParsedData(null)}>Cancel</button>
                    </div>
                  ))}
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
                      {renderTicket(
                        item,
                        (field, value) => editMultipleParsedField(idx, field, value),
                        () => fetchDetails(item.pnr, updateMultipleParsed(item.rowId)),
                        `Record ${idx + 1}`,
                        <button
                          className="pass-remove"
                          onClick={() => {
                            const updated = multipleParsed.filter((_, i) => i !== idx);
                            updated.length === 0 ? setMultipleParsed(null) : setMultipleParsed(updated);
                          }}
                        >
                          Remove
                        </button>,
                        <div className="form-actions">
                          <button className="btn-add-one" onClick={() => addOneParsed(item.rowId)} disabled={leavingRow !== null}>
                            Add this record
                          </button>
                        </div>
                      )}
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

              <div className="stats in" style={{ '--d': 4 }}>
                <div className="stat stat--saffron"><b key={listRecords.length}>{listRecords.length}</b><span>Total records</span></div>
                <div className="stat stat--white"><b key={pendingCount}>{pendingCount}</b><span>Pending</span></div>
                <div className="stat stat--green"><b key={mustCount}>{mustCount}</b><span>Importance: Must</span></div>
              </div>

              {listRecords.length > 0 ? RecordsSection() : (
                <p className="stats-note in" style={{ '--d': 5 }}>Your records will line up here, ready for Excel and PDF.</p>
              )}
            </div>
          </>
        )}

        {view === 'manual' && (
          <div className="sheet sheet--slide">
            <section className="intro intro--row">
              <button className="btn-back" onClick={() => setView('chat')} aria-label="Back to AI Assist">←</button>
              <div>
                <h1 className="title title--sm">Manual entry</h1>
                <p className="greet">Fetch the details from a PNR, or fill them in yourself.</p>
              </div>
            </section>

            <div className="card">
              <label className="cell cell--wide">
                <span className="cell-label">PNR Number</span>
                <input
                  type="text"
                  name="pnr"
                  className="mono"
                  inputMode="numeric"
                  value={formData.pnr}
                  onChange={handleInputChange}
                  placeholder="8246890298"
                />
              </label>
              <PnrLookup
                pnr={formData.pnr}
                lookup={formData.lookup}
                onFetch={() => fetchDetails(formData.pnr, updateManualForm)}
              />
              <div className="cell-grid">
                {[
                  { label: 'Passenger Name', name: 'name', placeholder: 'PRAMEELA RANI+1', wide: true },
                  { label: 'Train Number', name: 'train', placeholder: '18520', mono: true },
                  { label: 'No. of Berth', name: 'noOfBerth', placeholder: '2' },
                  { label: 'Destination', name: 'destination', placeholder: 'LTT-RJY', wide: true },
                  { label: 'Request From', name: 'requestFrom', placeholder: 'Secretary CR', wide: true },
                ].map(({ label, name, placeholder, wide, mono }) => (
                  <label className={`cell ${wide ? 'cell--wide' : ''} ${formData.flags?.[name] ? 'cell--check' : ''}`} key={name}>
                    <span className="cell-label">{label}</span>
                    <input
                      type="text"
                      name={name}
                      className={mono ? 'mono' : ''}
                      value={formData[name]}
                      onChange={handleInputChange}
                      placeholder={placeholder}
                    />
                    {formData.flags?.[name] && <span className="cell-note">{formData.flags[name]}</span>}
                  </label>
                ))}
                <label className={`cell cell--wide ${formData.flags?.date ? 'cell--check' : ''}`}>
                  <span className="cell-label">Date</span>
                  <input type="date" name="date" value={formData.date} onChange={handleInputChange} />
                  {formData.flags?.date && <span className="cell-note">{formData.flags.date}</span>}
                </label>
              </div>
              <ClassSelect
                value={formData.travelClass}
                flag={formData.flags?.travelClass}
                onChange={(value) => setFormData(prev => withEdit(prev, 'travelClass', value))}
              />
              <MustToggle
                value={formData.priority}
                onChange={(value) => setFormData(prev => ({ ...prev, priority: value }))}
              />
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
            onDelete={confirmDelete}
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
