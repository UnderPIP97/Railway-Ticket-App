// The Emergency Quota statement the office files: one row per ticket, in the office's own
// column layout, under a Hindi and English title.

export const STATEMENT_TITLE = [
  'आपातकालीन कोटा से आवंटित बर्थों की संख्या दर्शाने वाला विवरण / STATEMENT SHOWING THE NUMBER OF',
  'BERTHS ALLOTED FROM EMERGENCY QUOTA',
];

export const STATEMENT_HEAD = ['TRAIN NO', 'DATE', 'NAME OF PASS', 'PNR NO', 'CLASS', 'BERTH', 'FROM', 'TO', 'RMK', 'REQ FROM', 'MOBILE'];

// Millimetres, in the same order, with REQ FROM's two boxes before MOBILE. They add up to 273, the
// full width of a landscape page inside its margins.
export const STATEMENT_WIDTHS = [18, 22, 54, 25, 14, 14, 15, 15, 15, 34, 11, 36];

// The sheet writes dates as 08.11.2026 and splits the route into FROM and TO.
// REQ FROM takes two boxes: the official's position, then the initial of who asked.
export const statementRows = (records) => records.map((record) => {
  const [from = '', to = ''] = (record.destination || '').split('-').map((part) => part.trim());
  return [
    record.train,
    (record.date || '').replace(/\//g, '.'),
    (record.name || '').toUpperCase(),
    record.pnr,
    record.travelClass,
    record.noOfBerth,
    from,
    to,
    record.priority === 'Must' ? 'MUST' : '',
    record.requestFrom || '',
    record.requestInitial || '',
    record.mobile || '',
  ];
});

const TITLE_FONT = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", sans-serif';

// jsPDF can't join Devanagari letters correctly, so the browser draws the title,
// which it shapes properly, and the PDF carries it as a sharp image
export const statementTitleImage = async (widthMm) => {
  try {
    if (!document.querySelector('link[data-devanagari]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@700&display=swap';
      link.dataset.devanagari = '';
      document.head.appendChild(link);
      await new Promise((resolve) => { link.onload = resolve; link.onerror = resolve; });
    }
    await document.fonts.load(`700 40px ${TITLE_FONT}`, STATEMENT_TITLE[0]);
  } catch {
    // Offline: the phone's own Devanagari font is used instead
  }

  const pxPerMm = 12;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthMm * pxPerMm);
  canvas.height = Math.round(12 * pxPerMm);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // The first line is long, so it shrinks until it fits the table's width
  let size = 4.6 * pxPerMm;
  ctx.font = `700 ${size}px ${TITLE_FONT}`;
  while (ctx.measureText(STATEMENT_TITLE[0]).width > canvas.width && size > 2 * pxPerMm) {
    size -= 2;
    ctx.font = `700 ${size}px ${TITLE_FONT}`;
  }
  ctx.fillText(STATEMENT_TITLE[0], canvas.width / 2, canvas.height * 0.3);
  ctx.fillText(STATEMENT_TITLE[1], canvas.width / 2, canvas.height * 0.76);
  return canvas.toDataURL('image/png');
};
