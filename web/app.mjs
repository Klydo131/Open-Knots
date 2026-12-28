import { stories,previous,moveSlide,narration,makeDeck,keyAction,stepIndex,speakerNotes,enterScope } from './story.mjs';
import { icon } from './icons.mjs';
import { calm, choose, comfort, fileNamed, madeWith, stamped, useComfort } from './comfort.mjs';
import { atlas } from './atlas.mjs';
import { officeLocations } from './directory-map.mjs';
import { reviewPanel } from './review.mjs';
import { builder, practice, receiveFiles, restoreBuilder } from './builder.mjs';
import { home } from './home.mjs';
import { wear } from './days.mjs';
import { board } from './board.mjs';
import { church } from './church.mjs';
import { rooms } from './rooms.mjs';
import { territory } from './territory.mjs';
import { approvedTable } from './history.mjs';
import { toCsv } from './table.mjs';
import { launch } from './journey.mjs';
import { quarter } from './model.mjs';
import { drawSlide, themes, monthlyStory } from './slides.mjs';
import {
  HEADER, MAX_BYTES, METRICS, createState, ingest, reconcile, assess, reviewWeek,
  submitFieldQuarter, approveQuarter, reportRows, reportCsv, shareable, record,
  exportSession, importSession,
} from './model.mjs';
import { chartCanvas } from './chart.mjs';
import { ask, handOver, newPassword, passwordBox, showBox } from './ask.mjs';
import { LESSONS, learn, nextFor, start } from './learn.mjs';
import { isFindKey, openFind, pathFor } from './find.mjs';
import { feedback, sawPage, tellUs, watchSteps } from './feedback.mjs';
import { keeper } from './store.mjs';
import { account, enter } from './account.mjs';
import { nameOf, session } from './card.mjs';
import { MAX_LOCKED_BYTES, lock, lockedParts, unlock } from './lock.mjs';
import { mappedOffices, officeMap } from './directory-map.mjs';

const $ = selector => document.querySelector(selector);
const format = new Intl.NumberFormat('en');
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const page = $('#page');
const notice = $('#notice');
const tools = $('.tools');
// Every lesson starts here, so that each one can work on a practice copy. "Show me how" starts the next lesson of the page that is open.
const teach = lesson => start(lesson, { element, action, navigate, render, practice, view: () => view }).catch(error => status(error.message, true));
const howTo = () => { const lesson = nextFor(view); if (!lesson) return null; const b = action('Show me how', () => teach(lesson)); b.title = 'A lesson of about ' + lesson.minutes + ' minutes: ' + lesson.title; b.classList.add('how'); return b; };
const find = () => openFind({ element, navigate, extra: [...LESSONS.map(lesson => ({ name: lesson.title, about: 'Lesson, ' + lesson.minutes + ' minutes', words: 'learn how tutorial', run: () => teach(lesson) })),
  { name: 'Themes, movement and colors', about: 'Comfort', words: 'dark day night light animation contrast tema', run: () => $('#comfort').click() }, { name: 'Tell us what went wrong', about: 'Feedback', words: 'problem bug idea help', run: () => $('#feedback').click() }] });
$('#find').onclick = find;
useComfort();
const themeButton = $('#theme'), sayTheme = () => themeButton.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
themeButton.onclick = () => choose('theme', document.documentElement.dataset.theme === 'dark' ? 'day' : 'dark');
new MutationObserver(() => { sayTheme(); if (view === 'territory') render(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
sayTheme();
$('#comfort').onclick = () => comfort({ element, button: action });
$('#comfort').prepend(icon('sliders-horizontal'));
const navigation = [...document.querySelectorAll('[data-view]')];
let state = createState();
let view = 'home';
let mode = 'empty';
let demoAllowed = true;
// Imported reports, checks, approvals, notes and slide order stay on this device, like the work of the other tools.
const keep = keeper('reports', 'Studio'), PRACTICE = 'Practice figures only. A row can stand for one person, so do not import a real register.';
const keepReports = () => { if (mode === 'import') keep.later(() => JSON.stringify({ session: exportSession(state), library: state.library, editing }, (_, value) => value instanceof Set ? { set: [...value] } : value)); };
const openReports = value => {
  const found = JSON.parse(value, (_, x) => Array.isArray(x?.set) ? new Set(x.set) : x), opened = importSession(found.session).state;
  if (Array.isArray(found.library)) opened.library = found.library;
  return { state: opened, editing: found.editing && typeof found.editing === 'object' ? found.editing : {} };
};
let activeImport = null;
let union = '';
let quarterId = '';
let metric = 'baptism';
let expanded = '';
let reviewPage = 0;
let chartSettingsOpen = false;
const directory = { snapshot: null, loading: false, failed: false, union: '', selected: null };
const institutionData = { snapshot: null, loading: false, failed: false };

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

const text = (value, className = 'description') => element('p', className, value);
const badge = (value, style = '') => element('span', 'badge ' + style, value);
const card = (...items) => element('section', 'card', ...items);
const toolbar = (...items) => element('div', 'toolbar', ...items);
const heading = (title, subtitle, ...actions) => element('div', 'page-title',
  element('div', '', element('h1', '', title), text(subtitle)), toolbar(...actions));
const clock = time => new Date(time).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const name = key => METRICS[key][0];
const display = key => key.split('-').filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(' ');

function action(title, handler, primary = false) {
  const button = element('button', 'action' + (primary ? ' primary' : ''), title);
  button.type = 'button';
  button.addEventListener('click', handler);
  return button;
}

function select(label, options, value, onChange) {
  const input = element('select');
  for (const [key, title] of options) {
    const option = element('option', '', title);
    option.value = key;
    input.append(option);
  }
  input.value = value;
  input.disabled = options.length === 0;
  input.addEventListener('change', () => onChange(input.value));
  return element('label', 'field', label, input);
}

function check(label, onChange) {
  const input = element('input');
  input.type = 'checkbox';
  input.addEventListener('change', () => onChange(input.checked));
  return element('label', 'check', input, label);
}

function table(headers, rows, stack = false) {
  const head = element('tr', '', ...headers.map(value => {
    const cell = element('th', '', value);
    cell.scope = 'col';
    return cell;
  }));
  const body = rows.map(row => element('tr', '', ...row.map((value, index) => {
    const cell = element('td', '', value);
    if (stack) cell.dataset.label = headers[index];
    return cell;
  })));
  const content = element('table', stack ? 'stacked-table' : '', element('thead', '', head), element('tbody', '', ...body));
  if (stack) {
    content.setAttribute('role', 'table');
    head.setAttribute('role', 'row');
    for (const cell of head.children) cell.setAttribute('role', 'columnheader');
    for (const row of body) {
      row.setAttribute('role', 'row');
      for (const cell of row.children) cell.setAttribute('role', 'cell');
    }
  }
  return element('div', 'table-wrap', content);
}

// TextDecoder reports a wrong encoding in the browser's own words.
const readable = (error, encoding) => error instanceof TypeError ? encoding : error.message;
function status(message, error = false) {
  notice.hidden = !message;
  notice.className = error ? 'error' : '';
  notice.replaceChildren(message, ...(message ? [Object.assign(action('×', () => status('')), { ariaLabel: 'Close message' })] : []));
}

function navigate(next) {
  tools.open = false;
  if (next === 'sources') {
    demoAllowed = false;
    if (activeImport) return;
  }
  const canceled = Boolean(activeImport);
  activeImport = null;
  view = next;
  sawPage(next);
  status(canceled ? 'Import canceled. Return to Import data to select the file again.' : '');
  render();
  page.querySelector('h1')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

watchSteps();
$('.brand').addEventListener('click', () => navigate('home'));
$('#feedback').addEventListener('click', () => tellUs({ element, action, text, toolbar, select, check, status, download, navigate }, view));
for (const button of navigation) {
  button.addEventListener('click', () => navigate(button.dataset.view));
}
document.addEventListener('click', event => {
  if (tools.open && !tools.contains(event.target)) tools.open = false;
});
document.addEventListener('keydown', event => {
  if (isFindKey(event)) { event.preventDefault(); find(); }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !tools.open || event.defaultPrevented) return;
  event.preventDefault();
  tools.open = false;
  tools.querySelector('summary').focus();
});

function download(filename, blob) {
  const link = element('a');
  link.download = fileNamed(filename);
  link.href = URL.createObjectURL(blob);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function downloadText(filename, content, type) {
  download(filename, new Blob([content], { type: type + ';charset=utf-8' }));
}

async function exportChart(canvas, filename) {
  (await stamped(canvas)).toBlob(blob => {
    if (blob) download(filename, blob);
    else status('Unable to render the chart.', true);
  });
}

function selectedGroups() {
  const groups = reconcile(state).filter(group => group.union === union);
  const options = [...new Set(groups.map(group => group.quarterId))].sort().reverse();
  if (!options.includes(quarterId)) quarterId = options[0] ?? '';
  return { groups, options, current: groups.filter(group => group.quarterId === quarterId) };
}

function unionFilter() {
  const values = [...new Set(state.rows.map(row => row.union))].sort();
  if (!values.includes(union)) union = values[0] ?? '';
  return select('Union', values.map(key => [key, display(key)]), union, value => {
    union = value;
    reviewPage = 0;
    render();
    $('#page select')?.focus();
  });
}

function metricFilter() {
  return select('Metric', Object.keys(METRICS).map(key => [key, name(key)]), metric, value => {
    metric = value;
    render();
    [...page.querySelectorAll('select')].at(-1)?.focus();
  });
}

function firstIssue(groups) {
  for (const group of groups) {
    for (const measure of group.metrics.values()) {
      const [result, claimTotal] = assess(measure);
      if (result === 'Potential overlap' || result === 'Count differs' || result === 'Register missing') {
        return { group, measure, result, claimTotal };
      }
    }
  }
  return null;
}

function shortDate(date) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(date + 'T00:00:00Z'));
}

function fieldStatuses(groups) {
  const fields = new Map();
  for (const group of groups) {
    if (!fields.has(group.fieldQuarterId)) {
      fields.set(group.fieldQuarterId, { key: group.fieldQuarterId, name: display(group.mission),
        total: 0, reviewed: 0, submitted: state.fieldSubmissions.has(group.fieldQuarterId), counts: new Map() });
    }
    const field = fields.get(group.fieldQuarterId);
    field.total++;
    if (group.reviewed) field.reviewed++;
    for (const metric of group.metrics.values()) {
      if (metric.register !== null) field.counts.set(metric.id, (field.counts.get(metric.id) ?? 0) + metric.register);
    }
  }
  return [...fields.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function steps(reviewed, total, submitted, fields, approved) {
  const stages = [
    ['Review reports', reviewed + ' of ' + total + ' checked', total > 0 && reviewed === total],
    ['Submit field summaries', submitted + ' of ' + fields + ' submitted', fields > 0 && submitted === fields],
    ['Approve quarter', approved ? 'Approved' : fields > 0 && submitted === fields ? 'Ready to approve' : 'After field summaries', approved],
    ['Share report', approved ? 'Ready to download' : 'After quarter approval', false],
  ];
  const current = stages.findIndex(stage => !stage[2]);
  return element('section', 'flow', ...stages.map(([label, note, done], index) =>
    element('div', 'step' + (done ? ' done' : index === current ? ' current' : ''),
      element('span', 'step-mark', done ? '✓' : String(index + 1)),
      element('div', '', element('strong', '', label), element('small', '', note)))));
}

function mobileChart(series) {
  if (!series.length) return element('div', 'chart-mobile', text('No register counts for this metric yet.'));
  const max = Math.max(4, ...series.map(point => point.value));
  return element('div', 'chart-mobile', ...series.map(point => {
    const meter = element('meter', point.approved ? 'approved' : 'pending');
    meter.max = max;
    meter.value = point.value;
    meter.setAttribute('aria-hidden', 'true');
    return element('div', '',
      element('div', 'chart-mobile-label', element('strong', '', point.label),
        element('span', '', point.value === null ? 'Hidden' : format.format(point.value)),
        element('small', '', point.approved ? 'Approved' : 'In review')),
      meter);
  }));
}

function overview(published = false) {
  const filter = unionFilter();
  const { current } = selectedGroups();
  const availableQuarters = [...state.approvals].filter(key => key.startsWith(union + '|')).sort().reverse();
  const selectedQuarter = published && !availableQuarters.includes(quarterId) ? availableQuarters[0] ?? '' : quarterId;
  const period = selectedQuarter.split('|')[1];
  const totals = reportRows(state, union, published).filter(row => !published || row.period === period);
  const rows = published ? shareable(totals) : totals;
  const chartRows = rows.filter(row => row.metric === metric).slice(-8);
  const points = list => list.map(row => ({
    label: row.period, value: row.value, approved: row.approval === 'approved',
  }));
  const series = points(chartRows);
  const approved = state.approvals.has(selectedQuarter);
  const reviewed = current.filter(group => group.reviewed).length;
  const fields = fieldStatuses(current);
  const submitted = fields.filter(field => field.submitted).length;
  const baptism = rows.find(row => row.metric === 'baptism' && row.period === period);
  const scope = union ? display(union) + (period ? ' · ' + period : '') : 'Local workspace';
  const chartTitle = name(metric) + (published && period ? ' · ' + period : ' by quarter');
  const chartContext = (mode === 'demo' ? 'Demo data · ' : '') + scope +
    (published ? ' · Approved in Open Knots' : ' · Working register counts');
  const canvas = chartCanvas(series, chartTitle, chartContext, { compact: true });
  const demo = mode === 'demo';
  const prefix = demo ? 'open-knots-demo-' : 'open-knots-';
  const chartPeriod = published ? period?.toLowerCase().replace(' ', '-') : 'trend';
  const png = action(published ? 'Download PNG' : 'Download working PNG', () => exportChart(chartCanvas(points(shareable(chartRows)), chartTitle, chartContext),
    [prefix + union, metric, chartPeriod].join('-') + '.png'));
  const csv = action(published ? 'Download CSV' : 'Download working CSV', () => downloadText(prefix + (published ? 'approved' : 'working') + '.csv',
    reportCsv(rows, { demo }), 'text/csv'));
  csv.disabled = !rows.length;
  png.disabled = !series.length;
  const toReview = action('Review reports', () => navigate('reviews'), true);
  const toReport = action('Open stakeholder report', () => navigate('report'), approved);
  const chartSettings = element('details', '',
    element('summary', '', 'Chart settings and values'),
    element('div', 'toolbar', ...(!published && filter.querySelector('select').options.length > 1 ? [filter] : []), metricFilter()),
    ...(chartRows.length ? [table(['Quarter', 'Count', 'Status'], chartRows.map(row =>
      [row.period, row.value === null ? 'Hidden' : format.format(row.value), row.approval === 'approved' ? 'Approved' : 'In review']))] : []),
    ...(!published ? [toolbar(csv, png)] : []));
  chartSettings.classList.add('help', 'chart-settings');
  chartSettings.open = chartSettingsOpen;
  chartSettings.addEventListener('toggle', () => {
    if (chartSettings.isConnected) chartSettingsOpen = chartSettings.open;
  });
  const chart = card(element('div', 'card-head', element('div', '', element('h2', '', chartTitle),
    text(published ? 'Register counts approved in this workspace.' : 'Working counts from the church register.'))),
  canvas, mobileChart(series), chartSettings);
  chart.classList.add('trend-card');

  const reportFilter = select('Approved quarter', availableQuarters.map(key => [key, key.split('|')[1]]), selectedQuarter, value => {
    quarterId = value;
    render();
    [...page.querySelectorAll('.page-title select')].at(-1)?.focus();
  });
  if (published) return [
    heading('Stakeholder report', scope, ...(filter.querySelector('select').options.length > 1 ? [filter] : []),
      ...(availableQuarters.length > 1 ? [reportFilter] : []),
      action('Back to overview', () => navigate('overview'))),
    ...(approved ? [
      element('div', 'split', chart, card(badge('Approved'), element('h2', 'help', 'Share approved data'),
        text('Download approved totals for a spreadsheet or the selected chart for slides. Counts of 1 to 4 are hidden in both.'), element('div', 'help', toolbar(csv, png)))),
    ] : [card(element('h2', '', 'No approved quarter yet'),
      text('Review church reports and submit field summaries before approving a quarter.'),
      element('div', 'help', current.length ? toReview : action('Import data', () => navigate('sources'), true)))]),
  ];

  const issue = firstIssue(current.filter(group => !group.reviewed));
  const caseCard = issue ? card(
    badge(issue.result === 'Potential overlap' ? 'Possible double count' : issue.result, 'warn'),
    element('h2', 'help', display(issue.group.church)),
    text(name(issue.measure.id) + ' · Week of ' + shortDate(issue.group.week)),
    element('div', 'case',
      ...[...issue.measure.claims].map(([source, total]) =>
        element('div', '', text(display(source) + ' reported', 'stat-label'), element('strong', '', format.format(total)))),
      element('div', '', text('Combined claims', 'stat-label'), element('strong', '', format.format(issue.claimTotal))),
      element('div', '', text('In the church register', 'stat-label'),
        element('strong', '', issue.measure.register === null ? 'Missing' : format.format(issue.measure.register)))),
    text(issue.measure.register === null ? 'Add the church register before marking this report reviewed.'
      : 'Count each baptism or other event once, using the church register.', 'callout'),
    element('div', 'help', action('Review this report', () => {
      quarterId = issue.group.quarterId;
      expanded = issue.group.id;
      reviewPage = Math.floor(current.indexOf(issue.group) / 20);
      navigate('reviews');
    }, true))
  ) : card(element('h2', '', approved ? 'Quarter approved' : 'Reports to review'),
    text(approved ? 'The stakeholder report is ready to download.' :
      current.length ? reviewed === current.length ? submitted === fields.length
        ? 'Field summaries are ready for quarter approval.' : 'Church reports are checked. Submit the local field summaries next.'
        : 'Open the review list to check the remaining church reports.' : 'Import a CSV to start your first quarter.'));

  const mainAction = !current.length ? action('Import data', () => navigate('sources'), true)
    : reviewed === current.length ? action(approved ? 'Open stakeholder report' :
      submitted === fields.length ? 'Go to quarter approval' : 'Continue to field summaries',
      () => {
        navigate(approved ? 'report' : 'reviews');
        if (!approved) {
          const approval = page.querySelector(submitted === fields.length ? '.approval-card h2' : '.field-card h2');
          approval?.focus();
          approval?.scrollIntoView({ block: 'center' });
        }
      }, true) : toReview;
  return [
    heading('Quarterly reporting', 'Review church reports, submit field summaries and share approved totals.', mainAction, ...(availableQuarters.length && !approved ? [toReport] : [])),
    steps(reviewed, current.length, submitted, fields.length, approved),
    ...(baptism ? [element('section', 'card total-line', element('strong', '', format.format(baptism.value)),
      element('div', '', element('h2', '', approved ? 'Approved baptism accessions' : 'Baptism accessions in the register'), text(scope)))] : []),
    current.length ? element('div', 'split overview-grid', caseCard, chart) : caseCard,
  ];
}

function intake() {
  const input = element('input', 'file');
  input.type = 'file';
  input.id = 'csv-file';
  input.accept = '.csv,text/csv';
  const importButton = action('Check and import', async () => {
    if (activeImport) return;
    const file = input.files[0];
    if (!file) return status('Choose a CSV file first.', true);
    if (file.size > MAX_BYTES) return status('CSV exceeds 512 KB.', true);

    const attempt = {};
    activeImport = attempt;
    importButton.disabled = true;
    input.disabled = true;
    status('Reading CSV…');
    let result;
    try {
      const bytes = await file.arrayBuffer();
      if (activeImport !== attempt) return;

      const csv = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const target = mode === 'demo' ? createState() : state;
      result = ingest(target, csv);
      if (mode === 'demo') editing = {}; // Work on imported reports keeps its notes, titles and slide order.
      state = target;
      mode = 'import';
    } catch (error) {
      if (activeImport !== attempt) return;
      record(state, 'Import rejected', 'The submitted batch did not change the register or approvals.');
      status(readable(error, 'Save this file as “CSV UTF-8” and import it again.'), true);
      return;
    } finally {
      if (activeImport === attempt) {
        activeImport = null;
        importButton.disabled = false;
        input.disabled = false;
      }
    }
    render();
    status([
      result.added + ' rows added.',
      result.duplicates ? result.duplicates + ' duplicate rows skipped.' : '',
      result.reopenedFields ? result.reopenedFields + ' field summaries reopened.' : '',
      result.reopened ? result.reopened + ' quarter approvals reopened.' : '',
    ].filter(Boolean).join(' '));
  }, true);
  const label = element('label', 'field', 'Choose a CSV file');
  label.htmlFor = input.id;
  return [
    heading('Import data', 'Add church register counts and ministry reports from a prepared CSV.'),
    card(element('h2', '', 'Bring in a CSV file'),
      text(PRACTICE + ' For the real totals of a church or a mission use My church or the Union board.','callout'),
      text(mode === 'demo'
        ? 'A successful upload replaces the demo and starts a fresh workspace.'
        : 'Use the template to match the expected columns. Your file is read on this device.'),
      label, input, toolbar(importButton, action('Download CSV template', () =>
        downloadText('open-knots-template.csv', HEADER + '\r\n', 'text/csv'))),
      ...(mode === 'import' && state.rows.length ? [
        element('div', 'help', action('Review imported reports', () => navigate('reviews'))),
      ] : []),
      element('details', 'help', element('summary', '', 'CSV format and field rules'),
        text(HEADER, 'description csv-header'), text('Use the reporting date agreed with your local field in YYYY-MM-DD and lowercase slugs. The mission column holds the local field code. Use register as the reporter for individual events with count 1 and an opaque evt- reference. Use count 0 and a blank reference for an explicit weekly register zero. Ministry submissions use an aggregate count and a blank reference.'),
        text('Keep personal names, contact details and membership IDs in the source system. Up to 5,000 rows and 512 KB per file.'))),
    sessionBackup(),
  ];
}

function sessionBackup() {
  const input = element('input', 'file');
  input.type = 'file';
  input.id = 'session-file';
  input.accept = '.json,application/json';
  const secret = newPassword({ element, text }), opening = passwordBox(element, 'off');
  const openingField = element('div', 'field', element('label', 'field', 'Password of this backup', opening), showBox(element, opening));
  openingField.hidden = true;
  const file = () => 'open-knots-session-' + new Date().toISOString().slice(0, 10);
  const save = action('Download locked backup', async () => {
    save.disabled = true;
    try {
      const password = secret.password();
      status('Locking the backup…');
      const text = exportSession(state), locked = await lock(text, password);
      // Opened once before it is handed over, because a backup that does not open is worse than none.
      if (await unlock(lockedParts(locked), password) !== text) throw new Error('The backup could not be locked. Try again.');
      downloadText(file() + '-locked.json', locked, 'application/json');
      secret.clear();
      status('Locked backup downloaded. Keep the password somewhere safe and apart from the file. Nobody can recover it.');
    } catch (error) {
      status(readable(error, 'The backup could not be locked. Try again.'), true);
    } finally { save.disabled = false; }
  }, true);
  const plain = action('Download without a password', () => {
    if (!window.confirm('Anyone who gets this file can read every imported row. Download it without a password?')) return;
    downloadText(file() + '.json', exportSession(state), 'application/json');
    status('Session backup downloaded without a password. Anyone who gets the file can read every imported row.');
  });
  save.disabled = plain.disabled = mode !== 'import' || !state.rows.length;
  const readChosen = async () => {
    const chosen = input.files[0];
    if (!chosen) throw new Error('Choose a session backup first.');
    if (chosen.size > MAX_LOCKED_BYTES) throw new Error('Session backup is missing or larger than 4 MB.');
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await chosen.arrayBuffer());
    return { text, parts: lockedParts(text) };
  };
  input.addEventListener('change', async () => {
    opening.value = '';
    // A file that cannot be read is explained when it is restored.
    openingField.hidden = !(await readChosen().catch(() => null))?.parts;
    if (!openingField.hidden) opening.focus();
  });
  const restore = action('Restore backup', async () => {
    let result;
    restore.disabled = true;
    try {
      const { text, parts } = await readChosen();
      if (parts) {
        openingField.hidden = false;
        if (!opening.value) { opening.focus(); return status('This backup is locked. Type its password.', true); }
        status('Opening the backup…');
      }
      result = importSession(parts ? await unlock(parts, opening.value) : text);
    } catch (error) {
      return status(readable(error, 'This file is not an Open Knots session backup.'), true);
    } finally { restore.disabled = false; }
    if (!restore.isConnected) return;
    if (mode === 'import' && state.rows.length && !window.confirm('Restoring replaces the reports you have open. Continue?')) return status('');
    result.state.library = state.library; // Saved snapshots are not in a backup, so they stay.
    state = result.state;
    mode = 'import';
    editing = {};
    render();
    status(state.rows.length + ' rows restored.' + (result.dropped
      ? ' ' + result.dropped + ' review or approval steps no longer matched the rows and were reopened.' : ''));
  });
  opening.addEventListener('keydown', event => { if (event.key === 'Enter') restore.click(); });
  const saving = element('p', 'saving'), clear = action('Clear these reports', async () => {
    if (!confirm('Remove the imported reports, approvals, notes and snapshots from this device? This cannot be undone.')) return;
    await keep.forget();
    location.reload();
  });
  clear.disabled = mode !== 'import';
  keep.tell = () => { saving.textContent = keep.note; };
  keep.tell();
  const label = element('label', 'field', 'Choose a session backup');
  label.htmlFor = input.id;
  const box = card(element('h2', '', 'Keep and move your work'),
    text('Imported reports stay on this device until you clear them. Download a backup to keep a second copy or to continue on another device.'), saving,
    text('A backup contains every imported row, so lock it.', 'callout'),
    secret.boxes,
    toolbar(save, plain), element('h3', '', 'Continue from a backup'), label, input, openingField, toolbar(restore, clear));
  box.classList.add('keep');
  return box;
}

function reconciliation() {
  const unionSelect = unionFilter();
  const { current, options } = selectedGroups();
  const quarterSelect = select('Quarter', options.map(key => [key, key.split('|')[1]]), quarterId, value => {
    quarterId = value;
    reviewPage = 0;
    expanded = '';
    render();
    [...page.querySelectorAll('.page-title select')].at(-1)?.focus();
  });
  const title = 'Review church reports';
  if (!current.length) return [
    heading(title, 'Check the church register before approving the quarter.'),
    card(text('Import a CSV to start reviewing church reports.'),
      element('div', 'help', action('Import data', () => navigate('sources'), true))),
  ];
  const approved = state.approvals.has(quarterId);
  const reviewed = current.filter(group => group.reviewed).length;
  const fields = fieldStatuses(current);
  const allSubmitted = fields.every(field => field.submitted);
  const progress = element('progress');
  progress.max = current.length;
  progress.value = reviewed;
  progress.setAttribute('aria-label', 'Church reports reviewed');
  let attested = false;
  const approve = action('Approve quarter', () => {
    try {
      approveQuarter(state, quarterId, attested);
      render();
      status('Quarter approved. You can now open the stakeholder report.');
      page.querySelector('[data-share-report]')?.focus();
    } catch (error) { status(error.message, true); }
  }, true);
  approve.disabled = true;
  const pages = Math.ceil(current.length / 20);
  reviewPage = Math.min(reviewPage, pages - 1);
  const visible = current.slice(reviewPage * 20, (reviewPage + 1) * 20);
  const openId = visible.some(group => group.id === expanded) ? expanded :
    visible.find(group => !group.reviewed)?.id;
  const groups = visible.map(group => {
    const metrics = [...group.metrics.values()];
    const complete = metrics.every(item => item.register !== null);
    const details = element('details', 'review-item',
      element('summary', '', element('strong', '', display(group.church)),
        badge(group.reviewed ? 'Reviewed' : complete ? 'To review' : 'Register missing',
          group.reviewed ? '' : complete ? 'neutral' : 'warn')),
      text(display(group.mission) + ' · Week of ' + shortDate(group.week)),
      table(['Metric', 'Ministry reports', 'Claimed', 'In register', 'Check'], metrics.map(item => {
        const [checkResult, total] = assess(item);
        const label = checkResult === 'Counts align' ? 'Totals match' :
          checkResult === 'Potential overlap' ? 'Possible double count' : checkResult;
        return [name(item.id),
          [...item.claims].map(([source, count]) => display(source) + ' ' + format.format(count)).join(', ') || '—',
          item.claims.size ? format.format(total) : '—', item.register === null ? 'Missing' : format.format(item.register),
          badge(label, ['Counts align', 'Register only'].includes(checkResult) ? 'neutral' : 'warn')];
      }), true));
    details.open = openId === group.id;
    details.addEventListener('toggle', () => { if (details.isConnected && details.open) expanded = group.id; });
    if (!group.reviewed && complete) {
      const review = action('Mark reviewed', () => {
        try {
          reviewWeek(state, group.id);
          expanded = '';
          const remainingIndex = current.findIndex(item => !state.reviews.has(item.id));
          if (remainingIndex !== -1) reviewPage = Math.floor(remainingIndex / 20);
          render();
          status(display(group.church) + ' reviewed.');
          const target = remainingIndex === -1
            ? page.querySelector('.field-card input:enabled') : page.querySelector('.review-item[open] summary');
          target?.focus();
        } catch (error) { status(error.message, true); }
      }, true);
      review.disabled = true;
      details.append(check('I checked these counts against the church membership record.', checked => {
        review.disabled = !checked;
      }), review);
    } else if (!complete) {
      details.append(text('Import register evidence for the missing counts before marking this report reviewed.', 'callout'),
        element('div', 'help', action('Import data', () => navigate('sources'))));
    }
    return details;
  });
  function changePage(offset) {
    reviewPage += offset;
    expanded = '';
    render();
    (page.querySelector('.review-item[open] summary') ?? page.querySelector('.review-item summary'))?.focus();
  }
  const previous = action('Previous', () => changePage(-1));
  const next = action('Next', () => changePage(1));
  previous.disabled = reviewPage === 0;
  next.disabled = reviewPage === pages - 1;
  const fieldHeading = element('h2', '', 'Local field summaries');
  fieldHeading.tabIndex = -1;
  const fieldCard = card(fieldHeading, text('Check your field’s expected church reports. These submissions stay on this device.'),
    element('div', 'review-list', ...fields.map(field => {
      const ready = field.reviewed === field.total;
      const entry = element('section', 'review-item',
        element('h3', '', field.name), text(field.reviewed + ' of ' + field.total + ' church weeks checked'),
        badge(field.submitted ? 'Submitted' : ready ? 'Ready for coverage check' : 'Waiting for review',
          field.submitted ? '' : 'neutral'));
      if (field.counts.size) {
        entry.append(element('details', 'help', element('summary', '', 'View register totals'),
          table(['Metric', 'Count'], [...field.counts].map(([metric, value]) => [name(metric), format.format(value)]))));
      }
      entry.dataset.fieldSummary = '';
      if (ready && !field.submitted) {
        let confirmed = false;
        const submit = action('Submit summary', () => {
          try {
            submitFieldQuarter(state, field.key, confirmed);
            render();
            status(field.name + ' summary submitted in this workspace.');
            (page.querySelector('.field-card input:enabled') ??
              page.querySelector('.approval-card input:enabled') ?? page.querySelector('.field-card h2')).focus();
          } catch (error) { status(error.message, true); }
        }, true);
        submit.disabled = true;
        entry.append(check('I checked that this field’s expected church reports are accounted for.', checked => {
          confirmed = checked;
          submit.disabled = !checked;
        }), submit);
      }
      return entry;
    })));
  fieldCard.classList.add('field-card');
  const coverage = check('I checked all expected field summaries and the union totals for this quarter.', checked => {
    attested = checked;
    approve.disabled = !attested || !allSubmitted;
  });
  coverage.querySelector('input').disabled = !allSubmitted;
  const share = action('Open stakeholder report', () => navigate('report'), true);
  share.dataset.shareReport = '';
  const unionTotals = allSubmitted && !approved ? reportRows(state, union, false)
    .filter(row => row.period === quarterId.split('|')[1]) : [];
  const approvalHeading = element('h2', '', 'Approve the quarter');
  approvalHeading.tabIndex = -1;
  const approvalCard = card(element('div', 'card-head', approvalHeading,
    badge(approved ? 'Approved' : allSubmitted ? 'Ready to approve' : 'Waiting for fields', approved ? '' : 'neutral')),
    text(approved ? 'The totals approved in this workspace are ready to share.' : !allSubmitted
      ? 'Submit each local field’s summary before approving.' : 'Compare the received field summaries with your union’s reporting roster.'),
    ...(unionTotals.length ? [table(['Quarter total', 'Count'], unionTotals.map(row =>
      [name(row.metric), format.format(row.value)]))] : []),
    ...(approved ? [element('div', 'help', toolbar(share, action('Create slides', () => { Object.assign(editing, { union, level: 'union', entity: union, period: quarterId.split('|')[1], index: 0 }); navigate('studio'); }))) ] : [coverage, approve]));
  approvalCard.classList.add('approval-card');
  return [
    heading(title, 'Check each church week, then submit the field summaries for quarter approval.',
      ...(unionSelect.querySelector('select').options.length > 1 ? [unionSelect] : []), quarterSelect),
    element('div', 'split',
      card(element('h2', '', 'Church reports'), text(reviewed + ' of ' + current.length + ' reviewed'), progress,
        element('div', 'review-list', ...groups),
        ...(pages > 1 ? [element('div', 'help', toolbar(previous, text('Page ' + (reviewPage + 1) + ' of ' + pages), next))] : [])),
      element('div', 'approval-stack', fieldCard, approvalCard)),
  ];
}

function model() {
  return [
    heading('Data model', 'What each figure means, and how it is counted.'),
    card(element('h2', '', 'Membership metrics'), table(['Metric', 'Word in the file', 'What it means'],
      Object.entries(METRICS).map(([key, [label, description]]) => [label, key, description]), true),
    text('Keep baptism accessions, former-member baptisms and professions of faith separate. Compare ministry claims with the membership record. The membership record supplies the reported totals.', 'callout')),
    element('section', 'card stacked', element('h2', '', 'How a figure travels'),
      text('Each church week is reviewed first. The mission or conference then submits its summary, the union approves the quarter, and the report can be shared. New evidence opens the week, the summary and the approval again.'),
      text('These checks are recorded in this workspace. Use the local field’s calendar, reporting roster and official reporting rules for actual submissions.')),
  ];
}

function directoryMap() {
  const snapshot = directory.snapshot;
  const all = snapshot?.organizations ?? [];
  const unions = all.filter(item => item.level === 2);
  if (!unions.some(item => String(item.id) === directory.union)) directory.union = '';
  const organizations = directory.union ? all.filter(item => String(item.parentId) === directory.union) : all;
  const offices = mappedOffices(organizations);
  const scope = select('Union', [['', 'All Philippine unions'], ...unions.map(item => [String(item.id), item.name])],
    directory.union, value => {
      directory.union = value;
      directory.selected = null;
      render();
      $('#directory-union').focus({ preventScroll: true });
    });
  scope.classList.add('directory-scope');
  scope.querySelector('select').id = 'directory-union';
  const stamp = snapshot && dateTime.format(new Date(snapshot.fetchedAt));
  const refresh = action(directory.loading ? 'Checking directory…' : snapshot ? 'Refresh directory' : 'Load directory', async () => {
    directory.loading = true;
    directory.failed = false;
    refresh.disabled = true;
    refresh.textContent = 'Checking directory…';
    freshness.textContent = 'Checking the public Adventist directory.';
    try {
      const response = await fetch('/directory.json', { credentials: 'omit' });
      if (!response.ok) throw new Error('Directory unavailable.');
      directory.snapshot = await response.json();
      directory.failed = Boolean(directory.snapshot.stale);
    } catch {
      directory.failed = true;
    } finally {
      directory.loading = false;
      if (view === 'directory') {
        const active = document.activeElement;
        const focusId = active === document.body ? refresh.id : active?.id;
        const listOpen = page.querySelector('.directory-list')?.open;
        render();
        const list = page.querySelector('.directory-list');
        if (list) list.open = Boolean(listOpen);
        if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
      }
    }
  }, true);
  refresh.id = 'directory-refresh';
  refresh.disabled = directory.loading;
  const freshness = element('p', 'description',
    directory.loading ? 'Checking the public Adventist directory.' :
      directory.failed ? stamp ? 'Refresh failed. Showing the directory checked ' + stamp + '.' :
        'The directory is unavailable. Try again.' :
        stamp ? 'Directory checked ' + stamp + '.' : 'Load the latest available directory from Adventist OrgMast.');
  freshness.id = 'directory-freshness';
  freshness.setAttribute('role', 'status');
  refresh.setAttribute('aria-describedby', freshness.id);
  const sourceLink = element('a', '', 'Adventist OrgMast');
  sourceLink.id = 'directory-source';
  sourceLink.href = 'https://orgmast.adventist.info/';
  sourceLink.target = '_blank';
  sourceLink.rel = 'noreferrer';
  const map = element('div', 'directory-map-frame');
  const officeInfo = element('div', 'directory-office-info');
  officeInfo.id = 'directory-office-info';
  officeInfo.tabIndex = -1;
  function selectOffice(id) {
    showOffice(id);
    officeInfo.focus({ preventScroll: true });
    officeInfo.scrollIntoView({ block: 'nearest' });
  }
  const officeButtons = offices.map((office, index) => {
    const button = action((index + 1) + '. ' + office.name, () => selectOffice(office.id));
    button.setAttribute('aria-controls', officeInfo.id);
    button.classList.add('directory-office');
    button.id = 'directory-office-' + office.id;
    return button;
  });
  function showOffice(id) {
    directory.selected = id;
    const selected = offices.find(office => office.id === id);
    map.replaceChildren(officeMap(offices, id, selectOffice));
    officeButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(offices[index].id === id));
    });
    if (!selected) {
      officeInfo.replaceChildren(text(offices.length ? 'Choose an office to see its source.' :
        snapshot ? 'No published office locations are mapped for this selection. See the directory list for coverage.' :
          'Load the directory to see mapped offices.'));
      return;
    }
    const link = element('a', '', 'View office in Adventist Directory');
    link.id = 'directory-office-source';
    link.href = 'https://www.adventistdirectory.org/ViewAdmField.aspx?AdmFieldID=' + selected.code;
    link.target = '_blank';
    link.rel = 'noreferrer';
    officeInfo.replaceChildren(element('strong', '', selected.name),
      text(selected.parentName + ' · Address-derived location'),
      text('Office record updated ' + selected.updated + '.'), link);
  }
  showOffice(directory.selected);
  const groupName = directory.union ? 'Conferences and missions (' + organizations.length + ')'
    : 'Browse unions, conferences and missions';
  const summary = element('summary', '', groupName);
  const localFields = organizations.filter(item => item.level === 3).length;
  const scopeCount = (directory.union ? '' : unions.length + ' Philippine unions · ') +
    localFields + ' local conferences and missions';
  summary.id = 'directory-list-summary';
  const list = element('details', 'directory-list', summary,
    table(['Organization', 'Code', 'Reports to'],
      organizations.map(item => [item.name, item.code, item.parentName]), true));
  list.open = Boolean(directory.union);
  return [
    heading('Map & sources', 'Find which missions and conferences report to each union.',
      action('View institutions', () => navigate('institutions')), refresh),
    element('div', 'directory-grid',
      card(element('h2', '', 'Philippines'), map,
        text('Office locations · Natural Earth basemap'), officeInfo),
      card(element('h2', '', 'Organization directory'), freshness,
        element('p', 'description', 'Source ', sourceLink),
        ...(snapshot ? [scope, text(scopeCount + ' · ' + offices.length + ' mapped offices'),
          ...(offices.length ? [element('div', 'directory-office-list', ...officeButtons)] : []), list] : []))),
  ];
}

function institutionDirectory() {
  const snapshot = institutionData.snapshot;
  const stamp = snapshot && dateTime.format(new Date(snapshot.fetchedAt));
  const refresh = action(institutionData.loading ? 'Checking institutions…' : snapshot ? 'Refresh institutions' : 'Load institutions',
    async () => {
      institutionData.loading = true;
      institutionData.failed = false;
      refresh.disabled = true;
      refresh.textContent = 'Checking institutions…';
      freshness.textContent = 'Checking the public institution records.';
      try {
        const response = await fetch('/institutions.json', { credentials: 'omit' });
        if (!response.ok) throw new Error('Institution directory unavailable.');
        institutionData.snapshot = await response.json();
        institutionData.failed = Boolean(institutionData.snapshot.stale);
      } catch {
        institutionData.failed = true;
      } finally {
        institutionData.loading = false;
        if (view === 'institutions') {
          const active = document.activeElement;
          const focusId = active === document.body ? refresh.id : active?.id;
          render();
          if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
        }
      }
    }, true);
  refresh.id = 'institution-refresh';
  refresh.disabled = institutionData.loading;
  const freshness = element('p', 'description',
    institutionData.loading ? 'Checking the public institution records.' :
      institutionData.failed ? stamp ? 'Refresh failed. Showing OrgMast records checked ' + stamp + '.' :
        'The institution directory is unavailable. Try again.' :
        stamp ? 'OrgMast records checked ' + stamp + '.' : 'Load four selected institutions from Adventist OrgMast.');
  freshness.id = 'institution-freshness';
  freshness.setAttribute('role', 'status');
  refresh.setAttribute('aria-describedby', freshness.id);

  function sourceLink(label, url, id) {
    const link = element('a', '', label);
    link.href = url;
    link.id = id;
    link.target = '_blank';
    link.rel = 'noreferrer';
    return link;
  }

  const results = snapshot?.institutions.map(item => {
    const identity = sourceLink(item.name, 'https://www.adventistdirectory.org/viewEntity.aspx?EntityID=' + item.id,
      'institution-record-' + item.id);
    const location = sourceLink('Location source', item.locationUrl, 'institution-location-' + item.id);
    location.setAttribute('aria-label', 'Location source for ' + item.name);
    return [
      element('div', '', identity, text(item.sector)),
      element('div', '', item.locality, element('div', 'description', location)),
      item.orgUnitName,
    ];
  });
  const section = card(element('h2', '', 'Selected Philippine institutions'), freshness,
    ...(results ? [table(['Institution', 'Location', 'Listed under in OrgMast'], results, true)] : []));
  section.classList.add('institution-directory');
  const back = action('Back to map', () => navigate('directory'));
  back.id = 'institution-back';
  return [
    heading('Institutions', 'Compare published locations and directory affiliations.', back, refresh),
    section,
  ];
}

function library() {
  const filter = unionFilter();
  const rows = reportRows(state, union, true);
  const snapshots = state.library.filter(snapshot => snapshot.union === union);
  const save = action('Save approved snapshot', () => {
    state.library.unshift({ schemaVersion: 1, created: new Date().toISOString(), workspace: mode, union, rows });
    record(state, 'Approved snapshot saved', display(union) + ' · ' + rows.length + ' metric totals');
    render();
    status('Snapshot saved. Download a copy to share it.');
  }, true);
  save.disabled = !rows.length || state.library.length >= 20;
  const history = approvedTable(state, union);
  const share = action('Download for the Union board', () => {
    handOver({ element, action, text, select, toolbar, download, status }, 'Download for the Union board', (mode === 'demo' ? 'DEMO-' : '') + union + '-history.csv', history, 'This file holds approved totals, small counts included.');
  });
  share.disabled = !history.rows.length;
  return [
    heading('Library & history', 'Keep approved totals, and see what was checked in this session.', ...(filter.querySelector('select').options.length > 1 ? [filter] : [])),
    card(element('h2', '', 'Approved snapshots'),
      text('A snapshot keeps the approved totals as they are now. Download a copy before you close the tab.'),
      element('div', 'help', toolbar(save, share)),
      text('The Union board file holds approved totals for each mission or conference, for the shared folder. Church figures are not in it. Small counts are, so the totals stay right. Lock it before you share it.', 'hint'),
      ...(state.library.length >= 20 ? [text('The session library has reached its limit of 20 snapshots.')] : []),
      ...(snapshots.length ? [table(['Saved at', 'Union', 'Totals', 'File'], snapshots.map(snapshot => [
        clock(snapshot.created), display(snapshot.union), String(snapshot.rows.length), action('Download JSON', () =>
          downloadText('open-knots-snapshot.json', JSON.stringify(snapshot, null, 2) + '\n', 'application/json')),
      ]), true)] : [text('Nothing saved yet. Approve a quarter first, then save its totals here.')])),
    element('section', 'card stacked', element('h2', '', 'Session activity'),
      ...(state.history.length ? [table(['Time', 'Action', 'Detail'],
        state.history.map(event => [clock(event.time), event.label, event.detail]), true)] : [text('No import or review activity yet.')])),
  ];
}

let editing = {};
const look = { theme: 'Aurora', style: 'Bars', depth: 18, compare:true, layout:'Briefing', motion:true };
const levels = { union:'Union', mission:'Mission / Conference', church:'Local church' };

function sampleRows() {
  const rows = [];
  for (const month of [4,5,6,7,8,9]) {
    ['lakeside','hillcrest','brookside'].forEach((church,i) => {
      ['baptism','profession_of_faith','transfer_in','transfer_out'].forEach((metric,k) => {
        rows.push({ church, mission:i ? 'east-conference' : 'west-mission', union:'coastal-union',
          reporter:'register', date:'2026-0'+month+'-15', metric,
          count: 5 + (month*(i+3)+k*7+month*k)%13 + (month-4)*(4-k) });
      });
    });
  }
  return rows;
}
const samples = sampleRows();

function showAtlas(){
  const d=element('dialog','atlas');
  const canvas=element('canvas');
  const title=element('h2','','Philippine offices');
  const desc=text('Directory reference only · independent of membership reports. Select a pin or office code.','hint');
  const tilt=element('input');tilt.type='range';tilt.min=0;tilt.max=65;tilt.value=38;
  const turn=element('input');turn.type='range';turn.min=-80;turn.max=80;turn.value=0;
  let idx=0,hits;
  const place=text('');
  const locations=select('Office code',officeLocations.map((o,i)=>[String(i),o.code]),'0',v=>{idx=Number(v);draw();});
  function draw(){
    hits=atlas(canvas,+turn.value,idx,+tilt.value);
    const loc=officeLocations[idx];
    place.textContent=loc.code+' · '+loc.lat+'° N, '+loc.lon+'° E · Reference date '+loc.updated;
    locations.lastChild.value=String(idx);
  }
  tilt.oninput=turn.oninput=draw;
  canvas.onclick=event=>{
    const x=event.offsetX*960/canvas.clientWidth,y=event.offsetY*880/canvas.clientHeight;
    const i=hits.findIndex(p=>Math.hypot(p.x-x,p.y-y)<32);
    if(i>=0){idx=i;draw();}
  };
  d.append(toolbar(title,action('Close',()=>d.close())),desc,canvas,
    toolbar(locations,element('label','field','Tilt',tilt),element('label','field','Rotate',turn)),place);
  d.onclose=()=>d.remove();
  document.body.append(d);d.showModal();draw();
}

function studio() {
  const example = !state.rows.length;
  const rows = example ? samples : state.rows;
  const e = editing;
  const distinct = list => [...new Set(list)].sort();
  const periods = distinct(rows.map(row => quarter(row.date))).reverse();
  if (!periods.includes(e.period)) e.period = periods[0];
  const current = rows.filter(row => quarter(row.date) === e.period);
  const unions = distinct(current.map(row => row.union));
  if (!unions.includes(e.union)) e.union = unions[0];
  e.level ||= 'union';
  const entities = distinct(current.filter(row => row.union === e.union).map(row => row[e.level]));
  if (!entities.includes(e.entity)) e.entity = entities[0];
  enterScope(e);
  const approved = state.approvals.has(e.union+'|'+e.period);
  const demo = example || mode === 'demo';
  const ready = example || approved;
  const source = demo ? 'Sample data' : approved ? 'Approved' : 'Draft';
  const canCompare = example || (approved && state.approvals.has(e.union+'|'+previous(e.period)));
  const available = stories(rows,e,canCompare);
  // A new import can bring a measure that was not there when the order was chosen. It goes last.
  e.order = [...new Set([...(e.order ?? []),...available.map(s=>s.key)])];
  e.notes ||= {};
  available.sort((a,b)=>e.order.indexOf(a.key)-e.order.indexOf(b.key));
  e.omit ||= new Set();
  const slides = available.filter(s => !e.omit.has(s.key));
  function choose(key,values,caption,formatValue = v => v) {
    return select(caption,values.map(v => [v,formatValue(v)]),e[key],value => {
      e[key] = value;
      if (key === 'union' || key === 'level') delete e.entity;
      const edited = Boolean(e.title !== undefined || e.omit?.size || Object.values(e.notes ?? {}).some(Boolean));
      e.index = 0;
      render();
      [...page.querySelectorAll('.scopebar .field')].find(field => field.firstChild.textContent === caption)?.querySelector('select').focus();
      status(edited ? 'Your notes, slide order and title for the other report are kept. Switch back to see them.' : '');
    });
  }
  const filters = element('div','scopebar',choose('period',periods,'Quarter'),
    choose('union',unions,'Union',display),choose('level',Object.keys(levels),'Report level',v=>levels[v]),
    ...(e.level === 'union' ? [] : [choose('entity',entities,levels[e.level],display)]));
  const top = heading('Quarterly briefing',example ? 'Sample data · Replace these figures with a practice CSV.' :
    PRACTICE,action('Import CSV',()=>navigate('sources')));
  if (!slides.length) return [top,filters,card(element('h2','','No register data'),
    text('Ministry claims need supporting register entries.'),action('Review reports',()=>navigate('reviews')))];
  e.index = Math.min(e.index || 0,slides.length-1);
  const stage = element('canvas','projection');
  stage.setAttribute('aria-live','polite');
  const title = element('input','action');
  title.autocomplete = 'off';
  title.spellcheck = false;
  title.maxLength = 42;
  title.value = e.title ?? 'Membership report';
  const panel = element('div','design');
  const strip = element('div','film');
  const depth = element('input');
  depth.type = 'range'; depth.min = 1; depth.max = 30; depth.value = look.depth;
  const depthControl = element('label','field','3D depth',depth);
  const identity = check('Show organization name on slides', checked => {
    e.showName = checked;
    refresh();
  });
  const showName = identity.querySelector('input');
  showName.checked = e.showName ?? example;
  const config=()=>({...look,title:title.value.trim(),period:e.period,status:source,
    label:showName.checked ? display(e.entity) + (e.level==='church'?' · Local church':'') : levels[e.level]});
  function paint(target,index,width,progress=1) {
    drawSlide(target,slides[index],{ ...look, progress, title:title.value.trim(), period:e.period,
      label:showName.checked ? display(e.entity) + (e.level === 'church' ? ' · Local church' : '') : levels[e.level],
      status:source, number:(index+1)+'  /  '+slides.length },width);
  }
  const transcript = element('details','transcript');
  const notes=element('textarea','speaker');
  notes.maxLength=500; notes.rows=4;notes.spellcheck=false;
  notes.placeholder='Add a question or next step…';
  notes.oninput=()=>{e.notes[slides[e.index].key]=notes.value;};
  const talk=text('','script');
  const position=element('strong','');
  const quick=element('div','quick-read');
  const earlier=action('Move earlier',()=>reorder(e.index,e.index-1));
  const later=action('Move later',()=>reorder(e.index,e.index+1));
  function reorder(from,to){
    if(from===to||to<0||to>=slides.length)return;
    e.order=moveSlide(e.order,e.order.indexOf(slides[from].key),e.order.indexOf(slides[to].key));
    e.index=to;render();
    page.querySelector('.film button[aria-pressed=true]')?.focus();
  }
  function refresh() {
    const item = slides[e.index];
    position.textContent='Slide '+(e.index+1)+' of '+slides.length;
    earlier.disabled=e.index===0;later.disabled=e.index===slides.length-1;
    notes.value=e.notes[item.key]||'';
    talk.textContent=narration({...item,compare:look.compare?item.compare:''},e.period);
    const {months,headline} = monthlyStory(item,e.period);
    quick.replaceChildren(element('strong','',name(item.key)),element('strong','',String(item.total??'Withheld')),
      element('span','',[headline,look.compare && item.compare,item.partial && 'Reported months only'].filter(Boolean).join(' · ')));
    const rows = months.map((m,i)=>[m,item.values ? String(item.values[i] ?? 'No data') : 'Withheld']);
    rows.push([item.partial ? 'Reported months only' : 'Quarter total',String(item.total ?? 'Withheld')]);
    transcript.replaceChildren(element('summary','','Read chart as a table'),text(headline),
      table(['Period',name(item.key)],rows));
    paint(stage,e.index,1920);
    if(look.compare)transcript.append(text(item.compare||'Comparison unavailable. Both quarters need all three months, visible figures and approval for imports.'));
    
    depthControl.hidden = look.style !== '3D';
    [...strip.children].forEach((button,i) => {
      button.setAttribute('aria-pressed',String(e.index === i));
      paint(button.firstChild,i,320);
    });
    for (const b of panel.querySelectorAll('button[data-key]')) {
      b.setAttribute('aria-pressed',String(look[b.dataset.key] === b.title));
    }
  }
  let dragIndex=null;
  slides.forEach((slide,i) => {
    const button = action(name(slide.key),()=>{ e.index = i; refresh(); });
    const thumbnail = element('canvas');
    thumbnail.setAttribute('aria-hidden','true');
    button.prepend(thumbnail);
    button.draggable=true;
    button.ondragstart=event=>{dragIndex=i;event.dataTransfer.setData('text/plain',String(i));};
    button.ondragend=()=>{dragIndex=null;};
    button.ondragover=event=>event.preventDefault();
    button.ondrop=event=>{event.preventDefault();if(dragIndex!==null)reorder(dragIndex,i);};
    strip.append(button);
  });
  function choices(key,options) {
    return element('div','choices',...options.map(value => {
      const b = action(value,()=>{ look[key] = value; refresh(); });
      b.title = value; b.dataset.key = key;
      if (key === 'theme') b.classList.add(value);
      return b;
    }));
  }
  title.oninput = () => { e.title = title.value; refresh(); };
  depth.oninput = () => { look.depth = Number(depth.value); refresh(); };
  const design=element('section','tab-pane');
  const includeNotes=check('Include my notes in PowerPoint',()=>{});
  const speaking=element('section','tab-pane',element('h3','','Talking points'),talk,
    element('label','field','Presenter notes',notes),
    includeNotes,text('Automatic talking points are included. Leave personal information out of notes.','hint'));
  const review=reviewPanel({element,action,text,toolbar},e,slides,ready);
  const tabs=element('div','tabs');
  const panes=[design,speaking,review];
  function activate(i){
    e.pane=i;
    panes.forEach((pane,j)=>{pane.hidden=i!==j;tabs.children[j].setAttribute('aria-pressed',String(j===i));});
  }
  ['Design','Notes','Review'].forEach((label,i)=>{
    const b=action(label,()=>activate(i));
    b.prepend(icon(['settings-2','notebook-pen','share-2'][i]));
    tabs.append(b);
  });
  panel.append(tabs,...panes);
  activate(e.pane||0);
  const option=(label,key)=>{
    const control=check(label,checked=>{look[key]=checked;refresh();});
    control.firstChild.checked=look[key];return control;
  };
  design.append(element('div','field','Layout',choices('layout',['Briefing','Focus','Ledger'])),
    element('div','field','Chart style',choices('style',['Bars','Line','3D'])),depthControl,
    element('div','field','Color theme',choices('theme',Object.keys(themes))),
    element('label','field','Deck title',title),
    option('Compare previous quarter','compare'),option('Animate in presentation','motion'));
  const metrics = element('details','slide-options',element('summary','','Choose slides'));
  for (const item of available) {
    const included = !e.omit.has(item.key);
    const option = check(name(item.key),checked => {
      if (checked) e.omit.delete(item.key);
      else e.omit.add(item.key);
      e.index = 0;
      render();
      page.querySelector('.slide-options').open = true;
      page.querySelectorAll('.slide-options input')[available.indexOf(item)].focus();
    });
    const input = option.querySelector('input');
    input.checked = included;
    input.disabled = included && slides.length === 1;
    metrics.append(option);
  }
  design.append(identity,metrics);
  function present() {
    if (!ready) return;
    const dialog = element('dialog','theater');
    const screen = element('canvas','projection');
    let index = e.index;
    const counter = element('span');
    counter.setAttribute('aria-live','polite');
    const cover = element('div','cover');
    cover.hidden = true;
    let frame, presenter = null, started = Date.now(), clock;
    function show(previousIndex) {
      cancelAnimationFrame(frame);
      if(index!==previousIndex&&look.motion&&!calm()){
        const start=performance.now();
        function tick(time){
          if(!dialog.isConnected)return;
          const f=Math.min(1,Math.max(0,(time-start)/440));
          paint(screen,index,f===1?3840:1600,1-(1-f)**3);
          if(f<1)frame=requestAnimationFrame(tick);
        }
        tick(start);
        screen.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:260});
      }else paint(screen,index);
      counter.textContent = (index+1)+' / '+slides.length;
      updatePresenter();
    }
    function go(act) {
      if (act === 'black' || act === 'white') {
        const same = !cover.hidden && cover.dataset.shade === act;
        cover.dataset.shade = act;
        cover.hidden = same;
        return;
      }
      cover.hidden = true;
      const before = index;
      index = stepIndex(index,act,slides.length);
      if (index !== before) show(before);
    }
    // Presenter view: a second window for the presenter's screen, with notes, the next slide and a timer.
    function updatePresenter() {
      if (!presenter || presenter.closed) return;
      const doc = presenter.document;
      const item = slides[index], next = slides[index+1];
      doc.title = 'Presenter view · '+(index+1)+' of '+slides.length;
      doc.querySelector('[data-p=slide]').textContent = 'Slide '+(index+1)+' of '+slides.length+': '+name(item.key);
      doc.querySelector('[data-p=notes]').textContent = speakerNotes(item,e.period,look.compare,e.notes[item.key]||'');
      doc.querySelector('[data-p=next]').textContent = next ? 'Next: '+name(next.key) : 'Last slide';
    }
    function openPresenter() {
      if (presenter && !presenter.closed) { presenter.focus(); return; }
      presenter = window.open('','open-knots-presenter','width=720,height=560');
      if (!presenter) return status('Your browser blocked the presenter window. Allow pop-ups for this page, or use the Notes tab before presenting.',true);
      const doc = presenter.document;
      doc.title = 'Presenter view';
      // Copy the rules themselves: a link fails in the offline edition and in the installed app without its server.
      const sheet = new presenter.CSSStyleSheet();
      sheet.replaceSync([...document.styleSheets].flatMap(source => [...source.cssRules]).map(rule => rule.cssText).join('\n'));
      doc.adoptedStyleSheets = [sheet];
      doc.body.className = 'presenter-view';
      const part = (tag,key) => { const node = doc.createElement(tag); node.dataset.p = key; return node; };
      const time = part('p','time');
      doc.body.replaceChildren(part('h1','slide'),time,part('p','notes'),part('p','next'));
      const help = doc.createElement('p');
      help.textContent = 'Keys work in either window: arrows, Page Up and Page Down to move, B for a black screen, Esc to finish.';
      doc.body.append(help);
      doc.addEventListener('keydown',keys);
      clearInterval(clock);
      clock = setInterval(() => {
        if (presenter.closed) return clearInterval(clock);
        const s = Math.floor((Date.now()-started)/1000);
        time.textContent = 'Elapsed '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
      },1000);
      updatePresenter();
    }
    function keys(event) {
      if (event.key === 'Escape' && event.currentTarget !== dialog) { dialog.close(); return; }
      const act = keyAction(event);
      if (!act) return;
      event.preventDefault();
      go(act);
    }
    const controls = toolbar(action('← Previous',()=>go('previous')),counter,
      action('Next →',()=>go('next')),action('Presenter view',openPresenter),action('Exit',()=>dialog.close()));
    const player = element('div','player',screen,cover,controls);
    dialog.setAttribute('aria-label','Quarterly presentation');
    dialog.append(player);
    document.body.append(dialog);
    dialog.onkeydown = keys;
    dialog.onclose = () => { clearInterval(clock); if (presenter && !presenter.closed) presenter.close(); dialog.remove(); play.focus(); };
    dialog.showModal();
    // The show itself has the keys, not its first button. A mouse click on a button hands them back.
    player.tabIndex = -1;
    player.addEventListener('click',event=>{ if (event.detail) player.focus(); });
    player.focus();
    player.requestFullscreen?.().catch(()=>{});
    show(-1);
  }
  const play = action('Present',present,true);
  const save = action('Export 4K PNG',()=>{
    if (!ready) return;
    const frame = element('canvas');
    paint(frame,e.index);
    exportChart(frame,(demo?'sample-':'')+'open-knots-'+e.period.replace(' ','-')+'-'+slides[e.index].key+'.png');
  });
  const printDeck = action('Print / Save PDF',()=>{
    if (!ready) return;
    const pages = element('div','print-deck');
    slides.forEach((slide,i)=>{
      const canvas = element('canvas');
      paint(canvas,i,1920);
      pages.append(element('div', 'print-page', canvas, madeWith()));
    });
    document.body.append(pages);
    const cleanup = () => pages.remove();
    window.addEventListener('afterprint',cleanup,{once:true});
    try { window.print(); } catch (error) { cleanup(); throw error; }
  });
  play.disabled = save.disabled = printDeck.disabled = !ready;
  const ppt=action('PowerPoint',async()=>{
    if(!ready)return;
    ppt.disabled=true;
    try{
      const blob=await makeDeck(slides,config(),includeNotes.firstChild.checked?e.notes:{});
      download((demo?'sample-':'')+'Open-Knots-'+e.period.replace(' ','-')+'.pptx',blob);
    }catch{status('PowerPoint export failed. Try printing the deck instead.',true);}
    finally{ppt.disabled=false;}
  });
  ppt.disabled=!ready;
  ppt.prepend(icon('download'));play.prepend(icon('play'));
  top.lastChild.firstChild.prepend(icon('upload'));
  const journey=action('Story mode',()=>{ if(ready)launch(slides[e.index],config()); },true);
  journey.disabled=!ready; journey.id='journey'; play.classList.remove('primary');
  top.lastChild.append(ppt,play,journey);
  const map=action('Philippines',showAtlas);
  map.prepend(icon('map'));
  earlier.prepend(icon('chevron-left'));later.append(icon('chevron-right'));
  const seq=element('div','sequence',position,toolbar(earlier,later));
  
  refresh();
  document.fonts.ready.then(()=>{ if(stage.isConnected) refresh(); });
  const note = ready ? text(example ? 'Sample only. Import a CSV to replace these fictional totals.' :
    'Check the audience and title before sharing. These filters do not restrict access.','hint') :
    toolbar(text('Approve this union quarter to present or export.','hint'),action('Review reports',()=>{
      union = e.union; quarterId = union+'|'+e.period; navigate('reviews');
    }));
  return [top,filters,element('div','editor',element('section','deck',stage,quick,seq,strip,toolbar(save,printDeck,map),transcript,note),panel),
    text('Counts from 1 to 4 are hidden, along with the monthly breakdown for that measure. Missing months are labeled separately.','hint')];
}

// The figures Studio shows for the chosen quarter, with the same approval and small-count rules.
function studioFigures() {
  const e = editing, example = !state.rows.length;
  if (!e.period) throw new Error('Open Studio and choose a quarter first.');
  if (!example && !state.approvals.has(e.union + '|' + e.period)) throw new Error('Approve this union quarter before using its figures.');
  const items = stories(example ? samples : state.rows, e, false);
  if (!items.length) throw new Error('Studio has no figures for this quarter.');
  const months = monthlyStory(items[0], e.period).months;
  const source = (example || mode === 'demo' ? 'Sample ' : '') + e.period;
  return [
    { name: source + ' by month', columns: ['Month', ...items.map(s => name(s.key))],
      rows: months.map((month, i) => [month, ...items.map(s => s.values ? s.values[i] ?? 'No data' : 'Withheld')]) },
    { name: source + ' totals', columns: ['Measure', 'Total', 'Coverage'],
      rows: items.map(s => [name(s.key), s.total ?? 'Withheld', s.partial ? 'Reported months only' : 'Full quarter']) },
  ];
}

function render() {
  const directoryView = view === 'directory' || view === 'institutions';
  const activeView = directoryView ? 'directory' : view === 'report' ? 'overview' : view;
  const selected = navigation.find(button => button.dataset.view === activeView);
  for (const button of navigation) {
    if (button === selected) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('#account').toggleAttribute('data-here', view === 'account');
  tools.classList.toggle('active', view !== 'account' && tools.contains(selected));
  $('#environment').textContent = directoryView ? 'Public directory' :
    mode === 'demo' ? 'Demo data' : 'On this device';
  page.replaceChildren(...({ studio,
    home: () => home({ element, action, text, toolbar, status, navigate, card, render, find, teach }),
    builder: () => builder({ element, action, text, toolbar, select, check, card, status, download, render, figures: studioFigures, how: howTo() }),
    board: () => board({ element, action, text, toolbar, select, check, card, table, status, download, render, navigate, active: () => view === 'board' }),
    church: () => church({ element, action, text, toolbar, select, check, card, status, download, render, navigate, active: () => view === 'church' }),
    rooms: () => rooms({ element, action, text, toolbar, select, check, card, table, status, download, render, navigate, active: () => view === 'rooms' }),
    territory: () => territory({ element, action, text, toolbar, select, check, card, status, download, render, navigate, active: () => view === 'territory' }),
    feedback: () => feedback({ element, action, text, toolbar, select, check, card, table, status, download, render, navigate, active: () => view === 'feedback' }),
    account: () => account({ element, action, text, toolbar, select, check, card, table, status, download, render }),
    learn: () => learn({ element, action, text, toolbar, card, render, teach }),
    overview, report: () => overview(true), sources: intake,
    reviews: reconciliation, model, directory: directoryMap, institutions: institutionDirectory, library })[view]());
  if (view !== 'builder') { const title = page.querySelector('.page-title:not(.led) > div'), how = title && howTo(); if (how) title.append(how); }
  const path = pathFor(view, { element, navigate });
  if (path) page.append(path);
  page.querySelector('h1').tabIndex = -1;
  wear(view, $('#main'));
  keepReports();
}
for (const kind of ['input', 'click']) page.addEventListener(kind, () => { if (view === 'studio') keepReports(); });

await enter({ element, action, text, toolbar, select, check, status, download }, page);
$('#account').onclick = () => navigate('account');
if (session.me) { $('#account').setAttribute('aria-label', 'Account: ' + nameOf(session.me)); $('#account').dataset.in = ''; }
const restored = restoreBuilder().then(() => { if (view === 'builder' || view === 'home') render(); });
// "Open with Open Knots" in the computer's file list, once the app is installed.
globalThis.launchQueue?.setConsumer(async ({ files }) => {
  if (!files?.length) return;
  await restored;
  receiveFiles(files); view = 'builder'; render();
});
render();
const keptReports = await keep.open(openReports);
if (keptReports && mode === 'empty') {
  ({ state, editing } = keptReports);
  mode = 'import';
  if (view !== 'home') render();
}
try {
  const response = await fetch('/demo.csv');
  if (response.ok && response.status !== 204) {
    const demo = createState();
    ingest(demo, await response.text());
    if (demoAllowed && mode === 'empty') {
      state = demo;
      mode = 'demo';
      if (view !== 'home') render();
    }
  } else if (response.status !== 204) {
    throw new Error('The local demo is unavailable.');
  }
} catch (error) {
  if (demoAllowed && mode === 'empty') status(error.message, true);
}

// Installing keeps a copy of the app on this computer, so it opens without the server or the internet.
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  const button = $('#install');
  button.hidden = false;
  button.onclick = async () => { button.hidden = true; await event.prompt(); };
});
