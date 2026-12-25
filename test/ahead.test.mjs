import test from 'node:test';
import assert from 'node:assert/strict';
import { ahead, calendar, churchTable, findings, firstYear, handover, newBook, openBook, sampleBook } from '../web/flock.mjs';
import { churchDeck } from '../web/layouts.mjs';
import { toCsv } from '../web/table.mjs';

const Q = '2026 Q4', book = (now, past = {}) => ({ ...newBook(), church: 'Hope', town: 'T', quarters: { '2026 Q3': { baptism: 7, ...past }, [Q]: now } }), said = (...x) => findings(book(...x), Q).map(f => f.kind + ' ' + f.title).join('\n');

test('everyone baptized is asked about 3, 6 and 12 months later', () => {
  const b = { ...newBook(), quarters: { '2025 Q4': { baptism: 2 }, '2026 Q1': { baptism: 9 }, '2026 Q2': { baptism: 5 }, '2026 Q3': { baptism: 7 } } };
  assert.deepEqual(firstYear(b, Q).map(x => [x.key, x.from, x.joined]), [['stay3', '2026 Q3', 7], ['stay6', '2026 Q2', 5], ['stay12', '2025 Q4', 2]]);
  assert.deepEqual(ahead(b, Q).map(x => x.period + ' ' + x.from), ['2026 Q4 2026 Q3', '2026 Q4 2026 Q2', '2026 Q4 2025 Q4', '2027 Q1 2026 Q3', '2027 Q1 2026 Q1', '2027 Q2 2026 Q2', '2027 Q3 2026 Q3']);
});
test('an unanswered question is asked, a missing person is named as one, and a wrong count is refused', () => {
  assert.match(said({}), /care Ask about the 7 people baptized in 2026 Q3/);
  assert.match(said({ stay3: 6 }), /care 1 of the 7 people baptized in 2026 Q3 is missing after 3 months/);
  assert.match(said({ stay3: 7 }), /good All 7 people baptized in 2026 Q3 are still with us/);
  assert.match(said({ stay3: 0 }), /care 7 of the 7/);
  assert.match(said({ stay3: 8 }), /check More people stayed than were baptized/);
  assert.match(said({ baptism: 3, guide: 1 }), /care 2 new members have no friend/); assert.match(said({ baptism: 3, guide: 4 }), /check More friends/); assert.doesNotMatch(said({ baptism: 3, guide: 3 }), /friend/);
});
test('a plan is asked about until it is answered', () => {
  const plan = { what: 'Visit all' };
  assert.match(said({}, plan), /plan has no answer/); assert.match(said({ done: 'maybe' }, plan), /plan has no answer/);
  for (const done of ['yes', 'part', 'no']) assert.doesNotMatch(said({ done }, plan), /plan has no answer/);
  assert.equal(openBook(JSON.stringify(book({ done: 'part', stay3: 2 }))).quarters[Q].done, 'part');
});
test('the first year and plans never leave the church, and the whole church never sees them', () => {
  const b = sampleBook(Q), open = JSON.stringify(churchDeck(b, Q, 'plain', true)), board = JSON.stringify(churchDeck(b, Q, 'plain', false));
  assert.doesNotMatch(toCsv(churchTable(b)), /still|friend|month|plan|done/i);
  assert.doesNotMatch(open, /still with us|Last quarter we said|To visit/); assert.match(board, /5 of 7 new members are still with us/); assert.match(board, /Last quarter we said/);
});
test('calendar reminders hold no figure, no plan and no name, and no day has passed', () => {
  const b = { ...book({ what: 'SECRETPLAN' }), parent: 'SECRETMISSION' }; b.church = 'SECRETCHURCH'; b.quarters['2026 Q3'].baptism = 4711;
  const text = calendar(b, Q, new Date(2026, 11, 25)), days = [...text.matchAll(/DATE:(\d+)/g)].map(x => x[1]);
  assert.doesNotMatch(text, /SECRET|4711/);
  assert.equal(days[0], '20261226'); assert.ok(days.every(d => d > '20261225')); assert.ok(days.includes('20270307'), 'the first Sunday of March');
  assert.ok(text.split('\r\n').every(line => line.length < 75 && !line.includes('\n')));
  const ids = [...text.matchAll(/UID:(.*)/g)].map(x => x[1]); assert.equal(new Set(ids).size, ids.length); assert.match(text, /plan was done/);
});
test('the handover page names what is missing', () => {
  const b = { ...newBook(), quarters: { '2026 Q1': { members: 10, attendance: 5 }, '2026 Q3': { members: 10, acms: 8, unknown: 1, baptism: 2 } }, months: { '2026-07': { deposit: null, lines: [{ date: '2026-07-04', from: 1, to: 2, tithe: 5 }] }, '2026-09': { deposit: null, lines: [{ date: '', from: 1, to: 2, tithe: 5 }] } } }, h = handover(b, '2026 Q3'), text = h.open.join('\n');
  for (const part of [/No figures for 2026 Q2/, /attendance for 2026 Q3/, /No remittance sheet for August 2026|No remittance sheet for Aug/, /write the date/, /differ by 2/, /1 member to look for/]) assert.match(text, part);
  assert.deepEqual(handover(newBook(), Q), { kept: [], months: [], open: [], soon: [] });
});
