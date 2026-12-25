export const MAX_BYTES = 512_000;
export const HEADER = 'date,church,mission,union,metric,reporter,event_ref,count';
export const METRICS = Object.freeze({
  baptism: ['Baptism accessions', 'Membership additions by baptism, with former-member baptisms recorded separately.'],
  former_member_baptism: ['Former-member baptisms', 'Previously removed Adventist members received back into membership by baptism.'],
  profession_of_faith: ['Professions of faith', 'Distinct accessions by profession of faith.'],
  membership_removed: ['Membership removals', 'A pilot measure for recorded membership removals. Official reports use distinct loss categories.'],
  transfer_in: ['Transfers in', 'Recorded incoming membership transfers.'],
  transfer_out: ['Transfers out', 'Recorded outgoing membership transfers.'],
  death: ['Deaths', 'Recorded membership losses due to death.'],
});
const slug = /^[a-z][a-z0-9-]{0,39}$/;
const ref = /^evt-[a-z0-9][a-z0-9-]{0,59}$/;
const number = /^(0|[1-9]\d{0,5})$/;

export function quarter(date) {
  return date.slice(0, 4) + ' Q' + Math.ceil(Number(date.slice(5, 7)) / 3);
}

export function monday(date) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}

// Splits one CSV line into fields. Accepts RFC 4180 quoting ("a","b") as written by
// spreadsheets that quote every cell, and "" for a literal quote. Returns null when a
// quoted field is malformed. Line breaks inside quotes are not accepted.
export function splitFields(line) {
  const fields = [];
  let i = 0;
  for (;;) {
    if (line[i] === '"') {
      let value = '';
      i += 1;
      for (;;) {
        const next = line.indexOf('"', i);
        if (next === -1) return null;
        value += line.slice(i, next);
        if (line[next + 1] === '"') { value += '"'; i = next + 2; continue; }
        i = next + 1;
        break;
      }
      fields.push(value);
      if (i === line.length) return fields;
      if (line[i] !== ',') return null;
      i += 1;
    } else {
      const next = line.indexOf(',', i);
      const end = next === -1 ? line.length : next;
      const value = line.slice(i, end);
      if (value.includes('"')) return null;
      fields.push(value);
      if (next === -1) return fields;
      i = next + 1;
    }
  }
}

export function parseImport(input, limit = MAX_BYTES) {
  if (new TextEncoder().encode(input).length > limit) throw new Error('CSV exceeds 512 KB.');
  const [header, ...lines] = input.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  if (header.replaceAll(';', ',') === HEADER && header.includes(';')) throw new Error('This file separates its columns with semicolons. Save it again as a CSV with commas.');
  if (splitFields(header)?.join(',') !== HEADER) throw new Error('Use the exact column header from the CSV template.');
  // Spreadsheets often save empty rows as blank lines or a run of commas. Skip them, but keep row numbers.
  const rows = lines.map((line, index) => ({ line, lineNumber: index + 2 })).filter(({ line }) => !/^[\s,"]*$/.test(line));
  if (!rows.length || rows.length > 5000) throw new Error('Provide 1 to 5,000 rows per file.');
  return rows.map(({ line, lineNumber }) => {
    const bad = message => { throw new Error('Row ' + lineNumber + ' · ' + message); };
    const fields = splitFields(line);
    if (!fields) bad('Check the quotation marks in this row.');
    const [date, church, mission, union, metric, reporter, eventRef, count, ...extra] = fields;
    if (extra.length || count === undefined) bad('Expected eight comma-separated fields.');
    const parsedDate = new Date(date + 'T00:00:00Z');
    if (!/^20\d\d-\d\d-\d\d$/.test(date) || !Number.isFinite(+parsedDate) ||
        parsedDate.toISOString().slice(0, 10) !== date) bad('Provide a valid date in YYYY-MM-DD.');
    if (![church, mission, union, reporter].every(value => slug.test(value))) {
      bad('Use lowercase identifiers for church, mission, union and reporter.');
    }
    if (!Object.hasOwn(METRICS, metric) || !number.test(count)) bad('Unknown metric or invalid whole-number count.');
    if (reporter === 'register') {
      if (!(ref.test(eventRef) && count === '1') && !(eventRef === '' && count === '0')) {
        bad('A register event needs an opaque evt- reference and count 1. A zero needs a blank reference.');
      }
    } else if (eventRef) {
      bad('Ministry claims must leave event_ref blank.');
    }
    return { date, church, mission, union, metric, reporter, eventRef, count: Number(count) };
  });
}

export function createState() {
  return { rows: [], reviews: new Set(), fieldSubmissions: new Set(), approvals: new Set(), history: [], library: [] };
}

export const reviewKey = row => [row.union, row.mission, row.church, quarter(row.date), monday(row.date)].join('|');
export const quarterKey = row => [row.union, quarter(row.date)].join('|');
const fieldQuarterKey = row => quarterKey(row) + '|' + row.mission;
const rowKey = row => row.eventRef
  ? [row.church, row.eventRef].join('|')
  : [row.church, row.date, row.metric, row.reporter].join('|');
const zeroKey = row => [reviewKey(row), row.metric].join('|');

export function record(state, label, detail) {
  state.history.unshift({ label, detail, time: new Date().toISOString() });
  if (state.history.length > 100) state.history.pop();
}

export function ingest(state, input, limit) {
  const incoming = parseImport(input, limit);
  const registry = new Map();
  const missions = new Map();
  const rows = new Map();
  const zeros = new Set();
  const events = new Set();
  const added = [];
  for (const row of [...state.rows, ...incoming]) {
    const existing = rows.get(rowKey(row));
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(row)) throw new Error('A report or register reference conflicts with an existing row.');
      continue;
    }
    const parent = row.union + '|' + row.mission;
    if ((registry.has(row.church) && registry.get(row.church) !== parent) ||
        (missions.has(row.mission) && missions.get(row.mission) !== row.union)) {
      throw new Error('A church or mission has conflicting parent organizations.');
    }
    registry.set(row.church, parent);
    missions.set(row.mission, row.union);
    rows.set(rowKey(row), row);
    if (row.reporter === 'register') (row.count === 0 ? zeros : events).add(zeroKey(row));
  }
  for (const key of zeros) {
    if (events.has(key)) throw new Error('A register zero conflicts with register events in the same reporting week and quarter.');
  }
  if (rows.size > 15000) throw new Error('This session is limited to 15,000 rows.');
  const known = new Set(state.rows.map(rowKey));
  for (const [key, row] of rows) {
    if (!known.has(key)) added.push(row);
  }
  const reopened = new Set();
  const reopenedFields = new Set();
  for (const row of added) {
    state.reviews.delete(reviewKey(row));
    const fieldKey = fieldQuarterKey(row);
    if (state.fieldSubmissions.delete(fieldKey)) reopenedFields.add(fieldKey);
    const key = quarterKey(row);
    if (state.approvals.delete(key)) reopened.add(key);
  }
  state.rows = [...rows.values()];
  const duplicates = incoming.length - added.length;
  record(state, 'CSV checked', [added.length + ' rows added.', duplicates && duplicates + ' repeated rows skipped.',
    reopenedFields.size && reopenedFields.size + ' field summaries opened again.', reopened.size && reopened.size + ' approvals opened again.'].filter(Boolean).join(' '));
  return { added: added.length, duplicates, reopenedFields: reopenedFields.size, reopened: reopened.size };
}

export function reconcile(state) {
  const groups = new Map();
  for (const row of state.rows) {
    const id = reviewKey(row);
    if (!groups.has(id)) {
      groups.set(id, {
        id, quarterId: quarterKey(row), fieldQuarterId: fieldQuarterKey(row),
        quarter: quarter(row.date), week: monday(row.date),
        church: row.church, mission: row.mission, union: row.union, metrics: new Map(),
        reviewed: state.reviews.has(id),
      });
    }
    const group = groups.get(id);
    if (!group.metrics.has(row.metric)) {
      group.metrics.set(row.metric, { id: row.metric, register: null, claims: new Map() });
    }
    const metric = group.metrics.get(row.metric);
    if (row.reporter === 'register') metric.register = (metric.register ?? 0) + row.count;
    else metric.claims.set(row.reporter, (metric.claims.get(row.reporter) ?? 0) + row.count);
  }
  return [...groups.values()].sort((a, b) => b.week.localeCompare(a.week) || a.church.localeCompare(b.church));
}

export function assess(metric) {
  const claimTotal = [...metric.claims.values()].reduce((sum, count) => sum + count, 0);
  if (metric.register === null) return ['Register missing', claimTotal];
  if (claimTotal > metric.register) return ['Potential overlap', claimTotal];
  if (metric.claims.size && claimTotal < metric.register) return ['Count differs', claimTotal];
  return [metric.claims.size ? 'Counts align' : 'Register only', claimTotal];
}

export function reviewWeek(state, id) {
  const group = reconcile(state).find(item => item.id === id);
  if (!group || [...group.metrics.values()].some(metric => metric.register === null)) {
    throw new Error('Every reported metric needs register evidence before review.');
  }
  state.reviews.add(id);
  record(state, 'Church week checked', group.church + ' · week of ' + group.week + ' · ' + group.quarter);
}

export function submitFieldQuarter(state, key, attested) {
  const groups = reconcile(state).filter(group => group.fieldQuarterId === key);
  if (!attested || !groups.length || groups.some(group => !group.reviewed)) {
    throw new Error('Review all received church weeks and confirm field coverage first.');
  }
  state.fieldSubmissions.add(key);
  record(state, 'Local field summary submitted', key.split('|').join(' · '));
}

export function approveQuarter(state, key, attested) {
  const groups = reconcile(state).filter(group => group.quarterId === key);
  if (!attested || !groups.length || groups.some(group => !state.fieldSubmissions.has(group.fieldQuarterId))) {
    throw new Error('Submit all local field summaries and confirm union coverage first.');
  }
  state.approvals.add(key);
  record(state, 'Union approval recorded', key.split('|').join(' · '));
}

export function reportRows(state, union, approvedOnly) {
  const summaries = new Map();
  for (const row of state.rows) {
    if (row.union !== union || row.reporter !== 'register') continue;
    const approved = state.approvals.has(quarterKey(row));
    if (approvedOnly && !approved) continue;
    const period = quarter(row.date);
    const id = period + '|' + row.metric;
    if (!summaries.has(id)) {
      summaries.set(id, { union, period, metric: row.metric, value: 0, approval: approved ? 'approved' : 'pending' });
    }
    summaries.get(id).value += row.count;
  }
  return [...summaries.values()].sort((a, b) => a.period.localeCompare(b.period) || a.metric.localeCompare(b.metric));
}

// Files and pictures for others leave out counts of 1 to 4, because they can point to one person.
export const shareable = rows => rows.map(row => row.value > 0 && row.value < 5 ? { ...row, value: null } : row);

export function reportCsv(rows, { demo = false } = {}) {
  const header = 'union,quarter,metric,count,approval' + (demo ? ',source' : '');
  const lines = shareable(rows).map(({ union, period, metric, value, approval }) => {
    const fields = [union, period, metric, value ?? 'hidden', approval];
    if (demo) fields.push('synthetic-demo');
    return fields.join(',');
  });
  return [header, ...lines].join('\r\n') + '\r\n';
}

// A slide receives aggregates for exactly one entity and reporting period.
export function slideData(rows, scope) {
  const { period, union, level, entity } = scope;
  if (!['church', 'mission', 'union'].includes(level)) return [];
  const summary = new Map();
  for (const row of rows) {
    if (row.reporter !== 'register' || row.union !== union ||
        quarter(row.date) !== period || row[level] !== entity) continue;
    if (!summary.has(row.metric)) summary.set(row.metric, [null, null, null]);
    const values = summary.get(row.metric);
    const i = (Number(row.date.slice(5, 7)) - 1) % 3;
    values[i] = (values[i] ?? 0) + row.count;
  }
  return Object.keys(METRICS).filter(key => summary.has(key)).map(key => {
    const values = summary.get(key);
    const total = values.reduce((a, b) => a + (b ?? 0), 0);
    // Withhold the entire breakdown to prevent subtraction within a slide.
    const hidden = values.some(v => v > 0 && v < 5);
    return { key, total: total > 0 && total < 5 ? null : total,
      values: hidden ? null : values, partial: values.includes(null) };
  });
}

// Session backups: a file the operator downloads and restores. Nothing is kept in browser storage.
export const SESSION_FORMAT = 'open-knots-session';
export const MAX_SESSION_BYTES = 4_000_000;
const csvRow = row => [row.date, row.church, row.mission, row.union, row.metric, row.reporter, row.eventRef, row.count].join(',');

export function exportSession(state) {
  return JSON.stringify({
    format: SESSION_FORMAT, schemaVersion: 1, saved: new Date().toISOString(),
    rows: state.rows.map(csvRow),
    reviews: [...state.reviews], fieldSubmissions: [...state.fieldSubmissions], approvals: [...state.approvals],
    history: state.history,
  }) + '\n';
}

export function importSession(input) {
  if (typeof input !== 'string' || new TextEncoder().encode(input).length > MAX_SESSION_BYTES) {
    throw new Error('Session backup is missing or larger than 4 MB.');
  }
  let data;
  try { data = JSON.parse(input); } catch { throw new Error('This file is not an Open Knots session backup.'); }
  if (!data || data.format !== SESSION_FORMAT || data.schemaVersion !== 1) {
    throw new Error('This file is not an Open Knots session backup.');
  }
  const list = value => Array.isArray(value) && value.every(item => typeof item === 'string') ? value : null;
  const [rows, reviews, fields, approvals] = [data.rows, data.reviews, data.fieldSubmissions, data.approvals].map(list);
  if (!rows || !reviews || !fields || !approvals || rows.length > 15000) throw new Error('The session backup is damaged.');
  const state = createState();
  for (let start = 0; start < rows.length; start += 5000) {
    ingest(state, [HEADER, ...rows.slice(start, start + 5000)].join('\n'), MAX_SESSION_BYTES);
  }
  // Re-check every step against the rows, so a backup cannot mark unfinished work as reviewed or approved.
  const groups = reconcile(state);
  const evidenced = new Set(groups.filter(group => [...group.metrics.values()].every(metric => metric.register !== null)).map(group => group.id));
  for (const id of reviews) if (evidenced.has(id)) state.reviews.add(id);
  for (const key of fields) {
    const members = groups.filter(group => group.fieldQuarterId === key);
    if (members.length && members.every(group => state.reviews.has(group.id))) state.fieldSubmissions.add(key);
  }
  for (const key of approvals) {
    const members = groups.filter(group => group.quarterId === key);
    if (members.length && members.every(group => state.fieldSubmissions.has(group.fieldQuarterId))) state.approvals.add(key);
  }
  state.history = (Array.isArray(data.history) ? data.history : [])
    .filter(item => item && typeof item.label === 'string' && typeof item.detail === 'string' && typeof item.time === 'string')
    .slice(0, 99).map(({ label, detail, time }) => ({ label: label.slice(0, 200), detail: detail.slice(0, 500), time: time.slice(0, 40) }));
  const dropped = reviews.length + fields.length + approvals.length -
    (state.reviews.size + state.fieldSubmissions.size + state.approvals.size);
  record(state, 'Session restored', state.rows.length + ' rows · ' + state.approvals.size + ' quarter approvals' +
    (dropped ? ' · ' + dropped + ' steps no longer matched the rows and were reopened' : ''));
  return { state, dropped };
}
