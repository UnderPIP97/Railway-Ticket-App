// Reads booking details out of WhatsApp-style messages. This is the on-device
// fallback for when the AI reader is unavailable, and it powers the live chips.

// A date with no year means its next occurrence. Dates up to a month old stay in
// this year, since those are more likely late entries than bookings 11 months out.
export const inferYear = (day, month, today = new Date()) => {
  const candidate = new Date(today.getFullYear(), month - 1, day);
  const cutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
  return candidate < cutoff ? today.getFullYear() + 1 : today.getFullYear();
};

export const parseBlock = (block) => {
  // PNR - improved to handle various formats and separators
  const pnrMatch = block.match(/(?:PNR|Pnr)(?:\s+(?:no|number|Number|NO))?[:\s.–\-—]*(\d{10,12})/i);
  const pnr = pnrMatch ? pnrMatch[1] : '';

  // Train - improved to handle various formats and separators
  const trainMatch = block.match(/(?:TRN|Trn|Train)(?:\s+(?:no|number|Number|NO))?[:\s.–\-—]*(\d{4,5})/i);
  const train = trainMatch ? trainMatch[1] : '';

  // Date - convert various formats to DD/MM/YYYY
  let date = '';
  const dateMatch = block.match(/(?:DOJ|Dt|Date|Journey\s+Dt|Date\s+of\s+Journey)[:\s–\-—]*(\d{1,2})[-\/.] *(\d{1,2})(?:[-\/.] *(\d{2,4})?)?/i);
  if (dateMatch) {
    const day = dateMatch[1].padStart(2, '0');
    const month = dateMatch[2].padStart(2, '0');
    let year = dateMatch[3];
    if (!year) year = String(inferYear(Number(day), Number(month)));
    else if (year.length === 2) year = '20' + year;
    date = `${day}/${month}/${year}`;
  }

  // Name - improved to handle more formats including mixed case
  let name = '';
  const nameMatch = block.match(/(?:Name|Passenger)[:\s.–\-—]*([A-Za-z\s+\d]+?)(?:\s*\n|Mobile|Mob|\d{10}|Class|Regards|$)/i);
  if (nameMatch) {
    name = nameMatch[1].trim();
  } else {
    // Look for a line with name pattern
    const keywords = /^(PNR|TRN|DOJ|CLASS|BERTH|FROM|FRM|DP|MOBILE|MOB|GM|GMEQ|EQ|SECRETARY|PUNE|CSTM|LTT|NDLS|HWH|DBG|TO|REGARDS|GOOD|AFTERNOON|EVENING|MORNING|REQUEST|KINDLY|NEEDFUL|PLEASE|MA'AM|MADAM|SIR|DEAR)/i;
    const lines = block.split(/\n/);
    for (const line of lines) {
      const l = line.trim();
      // Match: "AMIT VERMA" or "Sharad sharma" or "PRAMEELA RANI+1"
      // Keep the +N suffix as part of the name
      if (/^[A-Z][A-Za-z\s]+(\+\d+)?$/.test(l) && l.replace(/\+\d+/, '').trim().length > 3 && l.length < 35 && !keywords.test(l)) {
        name = l;
        break;
      }
    }
  }
  // Remove +1, +2, +3 suffix from name
  name = name.replace(/\+\d+$/, '').trim();

  // No. of Berth - extract count and class separately
  let noOfBerth = '';
  const berthCountMatch = block.match(/(\d+)\s*berth/i);
  const berthCount = berthCountMatch ? berthCountMatch[1] : '';
  const classMatch = block.match(/(?:Class)[:\s–\-—]*([A-Z0-9]{1,3})(?:\s|\d|,|$|\n)/i);
  const travelClass = classMatch ? classMatch[1].toUpperCase() : '';

  if (berthCount && travelClass) {
    noOfBerth = `${travelClass}-${berthCount}`;
  } else if (travelClass) {
    // If only class is mentioned, default to CLASS-1
    noOfBerth = `${travelClass}-1`;
  } else if (berthCount) {
    noOfBerth = berthCount;
  }

  // Destination - improved to handle "From – LTT/ KYN To : PRYJ" format
  let destination = '';
  // Try format: "From – LTT/ KYN To : PRYJ"
  const destMatch1 = block.match(/(?:From|Frm)[:\s–\-—]*([A-Z\/\s]+?)\s*(?:To|TO)[:\s:–\-—]*([A-Z]+)/i);
  if (destMatch1) {
    const from = destMatch1[1].trim().replace(/\s*\/\s*/g, '/').split(/[\s\/]/)[0]; // Take first station
    const to = destMatch1[2].trim();
    destination = `${from}-${to}`;
  } else {
    // Try format: "LTT-RJY" or "LTT - RJY"
    const destMatch2 = block.match(/([A-Z]{3,5})\s*[-–\-—]\s*([A-Z]{3,5})/);
    if (destMatch2) {
      destination = `${destMatch2[1]}-${destMatch2[2]}`;
    }
  }

  // Request From - extract the authority name
  let requestFrom = '';
  const requestMatch = block.match(/\b(GM|Secretary\s*CR|Secretary|Chief\s*(?:Officer)?|Officer)\b/i);
  if (requestMatch) {
    const match = requestMatch[1].trim();
    if (/gm/i.test(match)) {
      requestFrom = 'GM';
    } else if (/secretary\s*cr/i.test(match)) {
      requestFrom = 'Secretary CR';
    } else if (/secretary/i.test(match)) {
      requestFrom = 'Secretary';
    } else if (/chief/i.test(match)) {
      requestFrom = 'Chief';
    } else if (/officer/i.test(match)) {
      requestFrom = 'Officer';
    }
  }

  // Priority
  const priority = /urgent|emergency/i.test(block) ? 'Urgent' : 'Important';

  return { train, date, name, pnr, noOfBerth, destination, requestFrom, priority };
};

export const splitMessages = (text) => {
  // Split into multiple messages by:
  // - WhatsApp timestamps: [DD/MM, HH:MM] Name:
  // - numbered lists (1. 2. 3.) followed by PNR/Train/etc
  // - "---" dividers
  // - double newlines ONLY if followed by PNR/Train/Name/DOJ
  const messageBlocks = text
    .split(/(?:\[\d{1,2}\/\d{1,2},\s*\d{1,2}:\d{2}\]\s*[A-Za-z\s]+:|---+|\d+\.\s+(?=PNR|Trn|TRN|Train|Name|DOJ)|\n{2,}(?=PNR|Trn|TRN|Train|Name|DOJ))/i)
    .map(b => b.trim())
    .filter(b => b.length > 5);
  return messageBlocks;
};

export const parseMessages = (text) => splitMessages(text).map(parseBlock).filter(r => r.pnr && r.train);
