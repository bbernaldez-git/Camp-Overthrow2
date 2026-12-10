import { google } from 'googleapis';
import { SCHEDULE_SEED, RATES_SEED } from './seeds';

export const TABS = {
  Bookings: ['id', 'createdAt', 'name', 'phone', 'email', 'type', 'discipline', 'date', 'startTime', 'durationMin', 'classId', 'classLabel', 'member', 'price', 'status', 'paid', 'notes', 'paymentMethod', 'gcashRef', 'proofUrl'],
  Schedule: ['id', 'discipline', 'day', 'time', 'style', 'capacity', 'active'],
  Rates: ['id', 'label', 'member', 'nonMember'],
};
const SEEDS = { Schedule: SCHEDULE_SEED, Rates: RATES_SEED };

let _client, _init;
const SHEET_ID = () => process.env.GOOGLE_SHEET_ID;

export const sheetsConfigured = () =>
  !!(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);

export const sheetUrl = () => `https://docs.google.com/spreadsheets/d/${SHEET_ID()}/edit`;

function client() {
  if (!_client) {
    const auth = new google.auth.JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    _client = google.sheets({ version: 'v4', auth });
  }
  return _client;
}

let sheetIds = {};

// Creates the Bookings / Schedule / Rates tabs (with headers + starter data) if they don't exist yet.
async function init() {
  if (!_init) {
    _init = (async () => {
      const s = client();
      const meta = await s.spreadsheets.get({ spreadsheetId: SHEET_ID() });
      const existing = {};
      meta.data.sheets.forEach((sh) => (existing[sh.properties.title] = sh.properties.sheetId));
      // Existing sheets from an older version: add any new header columns
      for (const t of Object.keys(TABS).filter((t) => t in existing)) {
        const h = await s.spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: `${t}!1:1` });
        if ((h.data.values?.[0] || []).length < TABS[t].length) {
          await s.spreadsheets.values.update({ spreadsheetId: SHEET_ID(), range: `${t}!A1`, valueInputOption: 'RAW', requestBody: { values: [TABS[t]] } });
        }
      }
      const missing = Object.keys(TABS).filter((t) => !(t in existing));
      if (missing.length) {
        const r = await s.spreadsheets.batchUpdate({
          spreadsheetId: SHEET_ID(),
          requestBody: { requests: missing.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) },
        });
        r.data.replies.forEach((rep) => (existing[rep.addSheet.properties.title] = rep.addSheet.properties.sheetId));
        for (const t of missing) {
          const rows = [TABS[t], ...(SEEDS[t] || []).map((o) => TABS[t].map((c) => String(o[c] ?? '')))];
          await s.spreadsheets.values.update({
            spreadsheetId: SHEET_ID(), range: `${t}!A1`, valueInputOption: 'RAW', requestBody: { values: rows },
          });
        }
      }
      sheetIds = existing;
    })().catch((e) => { _init = null; throw e; });
  }
  return _init;
}

export async function readTable(tab) {
  await init();
  const r = await client().spreadsheets.values.get({ spreadsheetId: SHEET_ID(), range: `${tab}!A:Z` });
  const rows = r.data.values || [];
  const cols = TABS[tab];
  return rows.slice(1).map((row, i) => {
    const o = { _row: i + 2 };
    cols.forEach((c, j) => (o[c] = row[j] ?? ''));
    return o;
  }).filter((o) => o.id);
}

const toRow = (tab, o) => TABS[tab].map((c) => String(o[c] ?? ''));

export async function appendRow(tab, obj) {
  await init();
  await client().spreadsheets.values.append({
    spreadsheetId: SHEET_ID(), range: `${tab}!A1`, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [toRow(tab, obj)] },
  });
  return obj;
}

// Re-reads the table first so row numbers are always current.
export async function updateById(tab, id, patch) {
  const rows = await readTable(tab);
  const cur = rows.find((r) => r.id === id);
  if (!cur) return null;
  const next = { ...cur, ...patch, id };
  await client().spreadsheets.values.update({
    spreadsheetId: SHEET_ID(), range: `${tab}!A${cur._row}`, valueInputOption: 'RAW', requestBody: { values: [toRow(tab, next)] },
  });
  return next;
}

export async function deleteById(tab, id) {
  const rows = await readTable(tab);
  const cur = rows.find((r) => r.id === id);
  if (!cur) return false;
  await client().spreadsheets.batchUpdate({
    spreadsheetId: SHEET_ID(),
    requestBody: { requests: [{ deleteDimension: { range: { sheetId: sheetIds[tab], dimension: 'ROWS', startIndex: cur._row - 1, endIndex: cur._row } } }] },
  });
  return true;
}

export const newId = (prefix = '') => prefix + Math.random().toString(36).slice(2, 8).toUpperCase();

export const parseRates = (rows) =>
  Object.fromEntries(rows.map((r) => [r.id, { id: r.id, label: r.label, member: Number(r.member) || 0, nonMember: r.nonMember === '' ? null : Number(r.nonMember) }]));
