import { normalizePriority } from '../src/history.js';
// Made-up test messages covering the synonyms and bad formats we expect to see.
// All names and numbers are invented. Real messages must never go in this file:
// the repo is public, so they belong in test/real-messages.local.js, which git ignores.

export const TODAY = new Date(2026, 10, 4); // 4 Nov 2026

const record = (train, date, name, pnr, berth, destination, requestFrom, priority = '') => {
  const [travelClass, noOfBerth] = berth.includes('-') ? berth.split('-') : ['', berth];
  return { train, date, name, pnr, travelClass, noOfBerth, destination, requestFrom, priority };
};

export const CASES = [
  {
    title: 'clean, labelled',
    text: 'PNR: 8412345678\nTrain: 12137\nDOJ: 26/11/2026\nName: AMIT VERMA\nClass: 3A 2 berth\nFrom: LTT To: PRYJ\nGM sir',
    expected: [record('12137', '26/11/2026', 'AMIT VERMA', '8412345678', '3A-2', 'LTT-PRYJ', 'GM')],
  },
  {
    title: 'dotted labels and short year',
    text: 'P.N.R No. 4512398760\nT.No 18520\nJrny Dt 28.11.26\nPsgr: Sharad Sharma\n2AC 1 seat\nLTT - RJY\nSecretary CR',
    expected: [record('18520', '28/11/2026', 'Sharad Sharma', '4512398760', '2A-1', 'LTT-RJY', 'Secretary CR')],
  },
  {
    title: 'all on one line',
    text: 'Pnr 2245678901 trn 11057 dt 05/12 Rekha Nair+1 SL LTT to ASR kindly do needful GM office',
    expected: [record('11057', '05/12/2026', 'Rekha Nair', '2245678901', 'SL-2', 'LTT-ASR', 'GM')],
  },
  {
    title: 'month written as a word',
    text: 'Sir please confirm\nName - Mrs Kavita Joshi\nTrain no 12951\nJourney date 3rd Dec\nPNR number 6523419870\nCC 1\nCSMT to NDLS\nFrom CCM',
    expected: [record('12951', '03/12/2026', 'Kavita Joshi', '6523419870', 'CC-1', 'CSMT-NDLS', 'CCM')],
  },
  {
    title: 'name on its own line, plus suffix',
    text: 'PRAKASH DESHMUKH+3\n7812340965\n12627 / 3AC\n10-12-2026\nSBC-NDLS\nDRM sir',
    expected: [record('12627', '10/12/2026', 'PRAKASH DESHMUKH', '7812340965', '3A-4', 'SBC-NDLS', 'DRM')],
  },
  {
    title: 'urgent, with a mobile number that is not the PNR',
    text: 'URGENT\nPNR 3345127890\nTr No 12110\nDOJ 15/11/2026\nPass: Sunil Patil\nMob 9876543210\nSL 2 berths\nFrm CSMT To MMR\nCPRO sir',
    expected: [record('12110', '15/11/2026', 'Sunil Patil', '3345127890', 'SL-2', 'CSMT-MMR', 'CPRO', 'Urgent')],
  },
  {
    title: 'WhatsApp timestamp and forward',
    text: '[04/11, 10:32] Ramesh Office: Forwarded\nPNR- 5512987640\nTrain- 22221\nDate- 20/11/26\nName- ANITA RAO\nClass- 1A, 2 berth\nFrom- CSMT To- NZM\nRequest from Secretary',
    expected: [record('22221', '20/11/2026', 'ANITA RAO', '5512987640', '1A-2', 'CSMT-NZM', 'Secretary')],
  },
  {
    title: 'several boarding stations',
    text: 'Pnr: 6612309875\nTRN: 12321\nDOJ-08/12/2026\nDINESH KUMAR\nClass: 2A 2 berth\nFrom – LTT/ KYN To : PRYJ\nGM',
    expected: [record('12321', '08/12/2026', 'DINESH KUMAR', '6612309875', '2A-2', 'LTT-PRYJ', 'GM')],
  },
  {
    title: 'spaces inside the PNR',
    text: 'PNR 841 234 5670\nTrain No: 12903\nDOJ: 01/01/2027\nName: Meena Iyer\n3A-1\nBCT-NDLS\nPCCM',
    expected: [record('12903', '01/01/2027', 'Meena Iyer', '8412345670', '3A-1', 'BCT-NDLS', 'PCCM')],
  },
  {
    title: 'Pax wording and word class',
    text: 'Pax Rohit Sinha + 1\nTicket no 9012345678\nExp 12261\nTravel date 12 Dec\nSleeper class\nex CSMT for HWH\nthrough MP office',
    expected: [record('12261', '12/12/2026', 'Rohit Sinha', '9012345678', 'SL-2', 'CSMT-HWH', ['MP', 'MP office', ''])],
  },
  {
    title: 'no year in January, after the new year',
    text: 'PNR 8123456709\nTrain 12859\nDOJ 05/01\nName Farah Khan\n3AC 1\nCSMT-HWH\nGM',
    expected: [record('12859', '05/01/2027', 'Farah Khan', '8123456709', '3A-1', 'CSMT-HWH', 'GM')],
  },
  {
    title: 'missing train and class',
    text: 'PNR 7123456098\nDOJ 22/11/2026\nName Suresh Menon\nLTT-CBE\nGM sir',
    expected: [record('', '22/11/2026', 'Suresh Menon', '7123456098', '', 'LTT-CBE', 'GM')],
  },
  {
    title: 'not a ticket request',
    text: 'Good morning sir, please see the meeting note and let me know by evening.',
    expected: [],
  },
  {
    title: 'numbered list of two',
    text: '1. PNR: 8412345611\nTrain: 12137\nDOJ: 26/11/2026\nName: AMIT VERMA\nClass: 3A 3 berth\nLTT-PRYJ\nGM sir\n2. PNR 2245678922\nTrain 18520\nDOJ 28/11\nName: SHARAD SHARMA\nClass: 2A 2 berth\nLTT-RJY\nSecretary CR',
    expected: [
      record('12137', '26/11/2026', 'AMIT VERMA', '8412345611', '3A-3', 'LTT-PRYJ', 'GM'),
      record('18520', '28/11/2026', 'SHARAD SHARMA', '2245678922', '2A-2', 'LTT-RJY', 'Secretary CR'),
    ],
  },
  {
    title: 'two requests separated by a blank line, no numbering',
    text: 'Kindly confirm both\n\nPNR 3312345678 Train 12005 DOJ 14/12/2026 NEHA GUPTA CC 2 NDLS-KLK\n\nPNR 3312345699 Train 12011 DOJ 15/12/2026 VIKRAM SETH EC 1 NDLS-CDG\n\nGM office',
    expected: [
      record('12005', '14/12/2026', 'NEHA GUPTA', '3312345678', 'CC-2', 'NDLS-KLK', 'GM'),
      record('12011', '15/12/2026', 'VIKRAM SETH', '3312345699', 'EC-1', 'NDLS-CDG', 'GM'),
    ],
  },
  {
    title: 'mixed Hindi-English wording',
    text: 'Sir ek ticket confirm karna hai\nPNR 6123098745\ngadi no 12137\ntarikh 18/11\nnaam Raju Yadav\n3A 1 seat\nCSMT se FZR\nGM sahab ka request hai\nbahut urgent',
    expected: [record('12137', '18/11/2026', 'Raju Yadav', '6123098745', '3A-1', 'CSMT-FZR', 'GM', 'Urgent')],
  },
];

// The same messages pasted together, in each way WhatsApp copies can arrive
const singles = [0, 5, 9, 3, 1].map((index) => CASES[index]);
const expectedAll = singles.flatMap(({ expected }) => expected);
CASES.push(
  {
    title: 'five messages with blank lines between',
    text: singles.map(({ text }) => text).join('\n\n'),
    expected: expectedAll,
  },
  {
    title: 'five messages with WhatsApp timestamps',
    text: singles.map(({ text }, index) => `[04/11, 10:3${index}] Ramesh Office: ${text}`).join('\n'),
    expected: expectedAll,
  },
  {
    title: 'five messages with nothing between them',
    text: singles.map(({ text }) => text).join('\n'),
    expected: expectedAll,
  },
);

const clean = (value) => String(value).toUpperCase().replace(/\s+/g, ' ').trim();

// Compares results to the expected records, field by field
// Expected answers were first written with three priorities. A ticket is now a Must or nothing.
const wanted = (field, value) => (field === 'priority' ? normalizePriority(value) : value);

export const scoreCase = (expected, actual) => {
  const fields = Object.keys(expected[0] || {});
  const results = [];
  expected.forEach((want, index) => {
    fields.forEach((field) => {
      const got = actual[index]?.[field] ?? '';
      const accepted = [wanted(field, want[field])].flat();
      results.push({ field, want: accepted.join(' or '), got, ok: accepted.some((value) => clean(value) === clean(got)) });
    });
  });
  return { results, countOk: expected.length === actual.length };
};
