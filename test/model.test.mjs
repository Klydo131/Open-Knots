import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HEADER, createState, ingest, reconcile, assess, reviewWeek, submitFieldQuarter, approveQuarter,
  reportRows, reportCsv, parseImport,
} from '../web/model.mjs';

const csv = (...rows) => [HEADER, ...rows].join('\n');
const row = (reporter, event, count, date = '2026-07-18', church = 'c', mission = 'm', union = 'u') =>
  [date, church, mission, union, 'baptism', reporter, event, count].join(',');

test('twenty claims remain visible while ten distinct register events count once', () => {
  const state = createState();
  const events = Array.from({ length: 10 }, (_, i) => row('register', 'evt-' + i, 1));
  const data = csv(row('youth', '', 10), row('children', '', 10), ...events);
  assert.equal(ingest(state, data).added, 12);
  const [group] = reconcile(state);
  assert.deepEqual(assess(group.metrics.get('baptism')), ['Potential overlap', 20]);
  assert.equal(group.metrics.get('baptism').register, 10);
  assert.deepEqual(reportRows(state, 'u', true), []);
  assert.throws(() => submitFieldQuarter(state, group.fieldQuarterId, true), /Review all/);
  assert.throws(() => approveQuarter(state, group.quarterId, true), /Submit all local field/);
  reviewWeek(state, group.id);
  assert.throws(() => submitFieldQuarter(state, group.fieldQuarterId, false), /confirm field coverage/);
  submitFieldQuarter(state, group.fieldQuarterId, true);
  assert.throws(() => approveQuarter(state, group.quarterId, false), /confirm union coverage/);
  approveQuarter(state, group.quarterId, true);
  const approved = reportRows(state, 'u', true);
  assert.equal(approved[0].value, 10);
  assert.match(reportCsv(approved), /u,2026 Q3,baptism,10,approved/);
  assert.deepEqual(ingest(state, data), { added: 0, duplicates: 12, reopenedFields: 0, reopened: 0 });
  assert.equal(state.approvals.size, 1);
  assert.equal(ingest(state, csv(row('register', 'evt-new', 1))).reopened, 1);
  assert.equal(state.reviews.size, 0);
  assert.deepEqual(reportRows(state, 'u', true), []);
});

test('count-only reports cannot become register totals and explicit zero remains visible', () => {
  const state = createState();
  ingest(state, csv(row('ministry', '', 0)));
  const [group] = reconcile(state);
  assert.deepEqual(assess(group.metrics.get('baptism')), ['Register missing', 0]);
  assert.throws(() => reviewWeek(state, group.id), /register evidence/);
  assert.deepEqual(reportRows(state, 'u', false), []);
  ingest(state, csv(row('register', '', 0)));
  assert.equal(reportRows(state, 'u', false)[0].value, 0);
  assert.throws(() => ingest(state, csv(row('register', 'evt-new', 1))), /zero conflicts/);
  assert.equal(state.rows.length, 2);
});

test('validation rejects malformed dates, unknown metrics, formula text and oversized files', () => {
  assert.throws(() => parseImport(csv(row('register', 'evt-x', 1, '2026-02-30'))), /valid date/);
  assert.throws(() => parseImport(csv(row('register', 'evt-x', 1).replace('baptism', 'constructor'))), /Unknown metric/);
  assert.throws(() => parseImport(csv(row('register', 'evt-x', 1, '2026-07-18', '=1'))), /lowercase identifiers/);
  assert.throws(() => parseImport('x'.repeat(512001)), /exceeds/);
  assert.throws(() => parseImport(csv(row('register', 'member-name', 1))), /opaque/);
});

test('conflicts are atomic and a week crossing quarters stays split', () => {
  const state = createState();
  ingest(state, csv(row('register', 'evt-a', 1, '2026-06-30'), row('register', 'evt-b', 1, '2026-07-01')));
  const groups = reconcile(state);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].week, groups[1].week);
  assert.notEqual(groups[0].quarter, groups[1].quarter);
  assert.throws(() => ingest(state, csv(row('register', 'evt-c', 1), row('register', 'evt-a', 1))), /conflicts/);
  assert.throws(() => ingest(state, csv(row('register', 'evt-new', 1, '2026-07-18', 'c', 'other'))), /parent/);
  assert.equal(state.rows.length, 2);
  const july = groups.find(group => group.quarter === '2026 Q3');
  reviewWeek(state, july.id);
  submitFieldQuarter(state, july.fieldQuarterId, true);
  approveQuarter(state, july.quarterId, true);
  ingest(state, csv(row('register', 'evt-new', 1, '2026-06-30')));
  assert.equal(state.approvals.size, 1);
  assert.equal(state.reviews.size, 1);
});

test('approving one union leaves another union pending', () => {
  const state = createState();
  ingest(state, csv(
    row('register', 'evt-1', 1, '2026-11-20'),
    row('register', 'evt-2', 1, '2026-11-20', 'c2', 'm2', 'u2'),
  ));
  const first = reconcile(state).find(group => group.union === 'u');
  reviewWeek(state, first.id);
  submitFieldQuarter(state, first.fieldQuarterId, true);
  approveQuarter(state, first.quarterId, true);
  assert.equal(reportRows(state, 'u2', true).length, 0);
  assert.equal(reportRows(state, 'u', true)[0].value, 1);
  assert.equal(reportRows(state, 'u2', false)[0].approval, 'pending');
});

test('each local field submits separately and new evidence reopens only the affected checks', () => {
  const state = createState();
  ingest(state, csv(
    row('register', 'evt-a', 1),
    row('register', 'evt-b', 1, '2026-07-18', 'c2', 'm2'),
  ));
  const [first, second] = reconcile(state);
  reviewWeek(state, first.id);
  reviewWeek(state, second.id);
  submitFieldQuarter(state, first.fieldQuarterId, true);
  assert.throws(() => approveQuarter(state, first.quarterId, true), /Submit all local field/);
  submitFieldQuarter(state, second.fieldQuarterId, true);
  approveQuarter(state, first.quarterId, true);
  assert.deepEqual(ingest(state, csv(row('register', 'evt-c', 1))), {
    added: 1, duplicates: 0, reopenedFields: 1, reopened: 1,
  });
  assert.deepEqual([...state.fieldSubmissions], [second.fieldQuarterId]);
  assert.deepEqual([...state.reviews], [second.id]);
  assert.deepEqual(reportRows(state, 'u', true), []);
});

test('baptism accessions and former-member baptisms have separate report totals', () => {
  const state = createState();
  ingest(state, csv(
    row('register', 'evt-new', 1),
    row('register', 'evt-return', 1).replace(',baptism,', ',former_member_baptism,'),
  ));
  assert.deepEqual(reportRows(state, 'u', false).map(item => [item.metric, item.value]),
    [['baptism', 1], ['former_member_baptism', 1]]);
});

test('demo CSV carries provenance while imported CSV keeps its schema', () => {
  const rows = [{ union: 'u', period: '2026 Q3', metric: 'baptism', value: 10, approval: 'approved' }];
  assert.equal(reportCsv(rows), 'union,quarter,metric,count,approval\r\nu,2026 Q3,baptism,10,approved\r\n');
  assert.equal(
    reportCsv(rows, { demo: true }),
    'union,quarter,metric,count,approval,source\r\nu,2026 Q3,baptism,10,approved,synthetic-demo\r\n',
  );
});

test('files for others leave out counts of 1 to 4', () => {
  const row = value => ({ union: 'u', period: '2026 Q3', metric: 'death', value, approval: 'approved' });
  assert.deepEqual(reportCsv([row(0), row(1), row(4), row(5)]).trim().split('\r\n').slice(1).map(line => line.split(',')[3]), ['0', 'hidden', 'hidden', '5']);
});
