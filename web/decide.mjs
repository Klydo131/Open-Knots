// What a meeting decided comes back with its result, on the Union board.
// Writing progress down and showing it helps goals to be reached (Harkin 2016, doi 10.1037/bul0000025), and figures help more when a
// plan stands beside them (Ivers 2026, doi 10.1002/14651858.CD000259.pub5). Those studies were about health and habits, not churches.
// A decision usually follows a weak figure, and a weak figure is usually followed by a better one without any help (Barnett 2005,
// doi 10.1093/ije/dyh299). So this page says whether the new figure is unusual, and never that a decision caused it.
import { comparison, inYear, parentOf, periodName, periodOf, say, shown, span, step, usualOf } from './history.mjs';
import { DONE } from './flock.mjs';
import { place, readKey, writeKey } from './store.mjs';

const MOST = 200, words = (value, most) => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, most) : '';
const time = value => typeof value === 'string' && periodOf(value.replace(/w$/, ''), true) === value.replace(/w$/, '');
// Only what is known is kept, whatever stands in the storage or in an account file. No figure is kept: they are read from the reports.
export const cleanDecisions = raw => (Array.isArray(raw) ? raw : []).flatMap(d => {
  const next = { id: words(d?.id, 40), org: words(d?.org, 200), name: words(d?.name, 200), measure: words(d?.measure, 80), label: words(d?.label, 80), period: d?.period, check: d?.check, what: words(d?.what, 200), who: words(d?.who, 80), done: Object.hasOwn(DONE, d?.done) ? d.done : '' };
  return next.id && next.org && next.measure && next.what && time(next.period) && time(next.check) ? [next] : [];
}).slice(-MOST);
// When to look again: soon, a little later, and a year later, which compares the same season.
export const checkTimes = period => [...new Set(({ 364: [7, 28, 364], 52: [4, 13, 52], 12: [1, 3, 12], 4: [1, 2, 4], 1: [1, 2] })[inYear(period)])].map(n => step(period, n));

export function resultOf(h, d) {
  const read = p => { const x = shown(h, d.org, d.measure, p); return !x ? { why: 'no report' } : x.hidden ? { why: 'hidden' } : { value: x.value, partly: !x.complete }; };
  const then = read(d.period), now = read(d.check), start = then.value === undefined ? '' : say(then.value) + ' in ' + periodName(d.period) + (then.partly ? ', with reports missing' : '');
  if (now.why === 'hidden' || then.why === 'hidden') return { state: 'hidden', then, now, words: 'A figure is hidden here, so that nobody can be worked out from it. Ask in person.' };
  if (now.why || now.partly) return { state: 'waiting', then, now, words: (start ? 'It was ' + start + '. ' : '') + 'The result comes with the report of ' + periodName(d.check) + '.' };
  const usual = usualOf(h, d.org, d.measure, d.check), gap = then.value === undefined || then.partly ? null : Math.round((now.value - then.value) * 1e6) / 1e6;
  const change = gap === null ? '' : gap ? ', ' + say(Math.abs(gap)) + (gap > 0 ? ' more' : ' fewer') : ', the same';
  return { state: 'ready', then, now, usual, words: (start ? 'From ' + start + ' to ' : '') + say(now.value) + ' in ' + periodName(d.check) + change + '.',
    meaning: d.done === 'no' ? 'It was not done yet, so this says nothing about the decision.' : usual?.words ? usual.words + (/[.]$/.test(usual.words) ? '' : '.') : 'There are not enough earlier figures to say whether this is more than chance.' };
}
// The ones that wait for an answer first, then the other results, then what is still to come.
export const inOrder = (h, list) => list.map(d => ({ d, r: resultOf(h, d) })).sort((a, b) => rankOf(a) - rankOf(b) || (a.d.check < b.d.check ? 1 : -1));
const rankOf = ({ d, r }) => r.state === 'waiting' ? 2 : d.done ? 1 : 0;
export const decisionsTable = (h, id, list) => ({ name: 'Decisions of ' + h.orgs.get(id).name, columns: ['Decision', 'Organization', 'Figure', 'Decided with', 'Then', 'Looked at again', 'Now', 'Done', 'What it says'],
  rows: inOrder(h, list).map(({ d, r }) => [d.what, h.orgs.get(d.org).name, h.measures[d.measure].label, d.period, r.then.value ?? null, d.check, r.state === 'ready' ? r.now.value : null, DONE[d.done] ?? '', r.meaning ?? r.words]) });
const within = (h, org, top) => { for (let id = org, n = 0; id && n < 20; id = parentOf(h, id), n++) if (id === top) return true; return false; };

// The plans churches chose to send, from the newest quarter that had begun by the chosen time. Those that got stuck come first, because
// solving a problem together helped health workers more than checking on them did (Rowe 2018, doi 10.1016/S2214-109X(18)30398-X).
export function plansOf(h, id, period) {
  const till = span(period)[0] + span(period)[1], all = [...h.plans.values()].filter(p => span(p.period)[0] < till && h.orgs.has(p.org) && within(h, p.org, id)), at = all.map(p => p.period).sort().at(-1);
  const stuck = p => ['Not yet', 'Partly'].includes(p.done) ? 0 : 1;
  return { period: at ?? null, list: all.filter(p => p.period === at).map(p => ({ ...p, name: h.orgs.get(p.org).name, before: h.plans.get(p.org + '|' + step(at, -1))?.what ?? '', done: Object.values(DONE).find(x => x.toLowerCase() === p.done.toLowerCase()) ?? '' }))
    .sort((a, b) => stuck(a) - stuck(b) || a.name.localeCompare(b.name, 'en')) };
}
// What the church itself answered about a plan that became a decision here.
export const churchSaid = (h, d) => { const plan = [...h.plans.values()].find(p => p.org === d.org && p.what === d.what); return plan ? plansOf(h, d.org, step(plan.period, 1)).list.find(p => p.period !== plan.period)?.done ?? '' : ''; };

let kept = { at: null, list: [] }, draft = null, every = false;
const example = () => [{ id: 'sample', org: 'coastal_union_mission', name: 'Coastal Union Mission', measure: 'baptism', label: 'Baptisms', period: '2026 Q2', check: '2026 Q3', what: 'Every church visits the guests of the July meetings before the quarter closes.', who: 'Personal ministries', done: '' }];
let trial = example();
export const restartSample = () => { trial = example(); draft = null; every = false; };

export function decideCard(ui, { h, at, sample, makeDeck }) {
  const { element, action, text, toolbar, select, card, status } = ui, box = card(), field = (label, input) => element('label', 'field', label, input);
  const sent = card(); let open = false;
  box.classList.add('decide-card'); sent.classList.add('decide-card');
  const button = (title, task, primary) => action(title, async () => { status(''); try { await task(); } catch (error) { status(error.message, true); } }, primary);
  // Read, changed and written in one go, so that two tabs cannot lose each other's decisions.
  const save = async next => {
    if (sample) trial = next(trial);
    else { const key = place('decisions'); await navigator.locks.request('open-knots-' + key, async () => { const list = next(cleanDecisions(await readKey('decisions'))); await writeKey('decisions', list); kept = { at: key, list }; }); }
    draw();
  };
  const mine = () => sample ? trial : kept.at === place('decisions') ? kept.list : [];
  const line = ({ d, r }) => {
    const row = element('article', 'decision ' + r.state), answers = element('div', 'segmented', ...Object.entries(DONE).map(([key, label]) => { const b = button(label, async () => { await save(list => list.map(x => x.id === d.id ? { ...x, done: x.done === key ? '' : key } : x)); focus(d.id, label); }); b.setAttribute('aria-pressed', String(d.done === key)); return b; }));
    answers.setAttribute('role', 'group'); answers.setAttribute('aria-label', 'Was it done?'); row.dataset.id = d.id;
    row.append(element('h3', '', d.what), element('p', 'hint', [h.orgs.get(d.org).name, h.measures[d.measure].label, d.who].filter(Boolean).join(', ')), element('p', 'decision-result', element('strong', '', r.words), ...(r.meaning ? [' ' + r.meaning] : [])),
      element('div', 'decision-answer', element('span', '', churchSaid(h, d) ? 'The church answered: ' + churchSaid(h, d) + '. Was it done?' : 'Was it done?'), answers, button('Remove', async () => { if (confirm('Remove this decision? This cannot be undone.')) { await save(list => list.filter(x => x.id !== d.id)); box.querySelector('button')?.focus(); } })));
    return row;
  };
  const focus = (id, label) => [...box.querySelectorAll('.decision')].find(x => x.dataset.id === id)?.querySelectorAll('.segmented button').forEach(b => b.textContent === label && b.focus());
  const form = () => {
    const times = checkTimes(draft.period), what = Object.assign(element('textarea', 'action'), { value: draft.what, maxLength: 200, rows: 2 }), who = Object.assign(element('input', 'action'), { value: draft.who, maxLength: 80, autocomplete: 'off' });
    what.oninput = () => { draft.what = what.value; }; who.oninput = () => { draft.who = who.value; };
    return element('div', 'decide-form', text(h.measures[draft.measure].label + ', ' + h.orgs.get(draft.org).name + ', ' + periodName(draft.period) + '. Choose another figure or time above first, if this is not the one.'),
      field('What was decided', what), element('div', 'decide-two', field('Who looks after it: an office, not a name', who), select('Look at it again with the figures of', times.map(p => [p, periodName(p)]), draft.check, value => { draft.check = value; })),
      toolbar(button('Keep this decision', async () => {
        if (!draft.what.trim()) { what.focus(); throw new Error('Write what was decided.'); }
        const [next] = cleanDecisions([{ ...draft, id: crypto.randomUUID(), name: h.orgs.get(draft.org).name, label: h.measures[draft.measure].label }]);
        if (mine().length >= MOST) throw new Error('There is room for ' + MOST + ' decisions. Remove an old one first.');
        await save(list => [...list, next]); draft = null; draw(); box.querySelector('.toolbar button')?.focus(); status('Decision kept' + (sample ? ' until this page is closed.' : ' on this device.'));
      }, true), button('Cancel', () => { draft = null; draw(); box.querySelector('.toolbar button')?.focus(); })));
  };
  function draw() {
    if (draft?.from && !(h.orgs.has(draft.from) && within(h, draft.from, at.org))) draft = null;
    if (draft && (draft.org !== (draft.from ?? at.org) || draft.measure !== at.measure || draft.period !== at.period)) draft = { ...draft, org: draft.from ?? at.org, measure: at.measure, period: at.period, check: checkTimes(at.period)[0] };
    const all = mine(), known = all.filter(d => h.orgs.has(d.org) && h.measures[d.measure]), here = inOrder(h, known.filter(d => within(h, d.org, at.org))), away = all.filter(d => !known.includes(d)), some = every ? here : here.slice(0, 4), due = here.filter(({ d, r }) => r.state === 'ready' && !d.done).length;
    box.replaceChildren(element('h2', '', 'What we decided'),
      text(here.length ? due ? due + (due === 1 ? ' result is' : ' results are') + ' in. Say first whether it was done.' : 'Each decision comes back here with its result when the report arrives.' : 'Write down what a meeting decides about a figure. It comes back here with its result when the report arrives.'),
      ...some.map(line), ...(some.length < here.length ? [button('Show all ' + here.length, () => { every = true; draw(); })] : []),
      ...(here.length ? [text('A weak figure is often followed by a better one without any help. So this says whether a result is unusual, never that a decision caused it.', 'hint')] : []),
      ...(away.length ? [element('details', 'tool', element('summary', '', 'Decisions about places or figures not in these reports (' + away.length + ')'), ...away.map(d => element('div', 'ask-line', element('span', '', d.what + ' ' + [d.name, d.label, periodName(d.period)].filter(Boolean).join(', ')), button('Remove', async () => { if (confirm('Remove this decision? This cannot be undone.')) await save(list => list.filter(x => x.id !== d.id)); }))))] : []),
      draft ? form() : toolbar(button('Write down a decision', () => { draft = { org: at.org, measure: at.measure, period: at.period, check: checkTimes(at.period)[0], what: '', who: '' }; draw(); box.querySelector('textarea').focus(); }),
        ...(here.length ? [button('Make slides of the decisions', async () => { await makeDeck(here.slice(0, 20), decisionsTable(h, at.org, here.map(x => x.d))); ui.navigate('builder'); })] : [])));
  }
  function drawPlans() {
    const { period, list } = plansOf(h, at.org, at.period), some = open ? list : list.slice(0, 4);
    sent.hidden = !list.length;
    if (!list.length) return;
    sent.replaceChildren(element('h2', '', 'What the churches plan'), text('Plans made after ' + periodName(period) + '. Those that got stuck come first: ask how you can help.'),
      ...some.map(p => element('article', 'decision', element('h3', '', p.what || 'No new plan was sent'), element('p', 'hint', [p.name, p.who, p.when].filter(Boolean).join(', ')),
        ...(p.done ? [element('p', 'decision-result', element('strong', '', 'The plan before it, ' + { Done: 'done', Partly: 'partly done', 'Not yet': 'not done yet' }[p.done] + (p.before ? ': ' : '.')), p.before)] : []),
        ...(p.what ? [toolbar(button('Follow this plan', () => { draft = { from: p.org, org: p.org, measure: at.measure, period: at.period, check: checkTimes(at.period)[0], what: p.what, who: p.who.slice(0, 80) }; draw(); box.scrollIntoView({ block: 'nearest' }); box.querySelector('textarea').focus(); }))] : []))),
      ...(some.length < list.length ? [button('Show all ' + list.length, () => { open = true; drawPlans(); })] : []),
      text('Each church chose to send its plan. A church without one here has done nothing wrong.', 'hint'));
  }
  draw(); drawPlans();
  if (!sample) readKey('decisions').then(raw => { const next = { at: place('decisions'), list: cleanDecisions(raw) }; if (JSON.stringify(next) !== JSON.stringify(kept)) { kept = next; if (box.isConnected) draw(); } }, () => status('The decisions kept on this device cannot be read.', true));
  // Another period or figure on the board changes what a new decision is about, and nothing else.
  return { node: element('div', '', sent, box), follow: () => { if (draft) draw(); drawPlans(); } };
}
