import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseDelimited, makeTable, figured, cellValue, toCsv, toClipboard, sortRows, filterRows, groupRows, notNumbers, columnsToRows, move } from '../web/table.mjs';
import { palette, MAX_ITEMS, figureOf, saveProject, openProject, chartData, dataItem, renameColumn, slideTable, membership, membershipValues, lostColumns, replaceTable, readCaptions, plainVideo } from '../web/project.mjs';
import { sampleProject, headlines, arrangements, deckFrom, finished, freeSpot, settled, sizeFor, isSample, tall, LAYOUTS } from '../web/layouts.mjs';
import { clicks } from '../web/show.mjs';
import { makeWorkbook, makePowerPoint, sheetNames } from '../web/office.mjs';
import { DAY_TEMPLATE, STANDARD, templateBook } from '../web/history.mjs';
import { headingRow } from '../web/table.mjs';
import { makeDeck } from '../web/story.mjs';

globalThis.window = globalThis; // The vendored bundle attaches itself to window, as in the browser.
vm.runInThisContext(readFileSync(new URL('../web/powerpoint.js', import.meta.url), 'utf8'), { importModuleDynamically: vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER });
delete globalThis.window;

const table = makeTable('T', parseDelimited('Church\tMonth\tCount\nHope\tJan\t10\nGrace\tJan\t2\nHope\tFeb\t\nGrace\tFeb\t1,500'));

test('spreadsheet text is read with quotes, line breaks and semicolons', () => {
  assert.deepEqual(parseDelimited('\uFEFFa,b\r\n"x, ""y""\nz",2'), [['a', 'b'], ['x, "y"\nz', '2']]);
  assert.deepEqual(parseDelimited('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']]);
  assert.throws(() => parseDelimited('a,b\n"open,1'), /never closed/);
  assert.deepEqual(makeTable('T', [['A', 'a', ''], ['1', '2', '3']]).columns, ['A', 'a 2', 'Column 3']);
});
test('codes, dates and percentages are not turned into numbers', () => {
  assert.deepEqual(['1,234', '-2.5', '0', '007', '12%', '2026-01-02', '1,5', '12345678901234567', '', '1e5'].map(cellValue),
    [1234, -2.5, 0, '007', '12%', '2026-01-02', '1,5', '12345678901234567', null, '1e5']);
});
test('sort, filter, group and reshape give new tables', () => {
  const before = structuredClone(table);
  assert.deepEqual(sortRows(table, 'Count', true).rows.map(r => r[2]), [1500, 10, 2, null]);
  assert.deepEqual(filterRows(table, 'Count', 'over', '2').rows.map(r => r[2]), [10, 1500]);
  assert.throws(() => filterRows(table, 'Count', 'over', 'many'), /number/);
  assert.deepEqual(groupRows(table, 'Church', 'sum', 'Count').rows, [['Hope', 10], ['Grace', 1502]]);
  // An empty cell is not a zero, so it does not lower the average.
  assert.deepEqual(groupRows(table, 'Church', 'average', 'Count').rows, [['Hope', 10], ['Grace', 751]]);
  assert.deepEqual(groupRows(table, 'Church', 'count').rows, [['Hope', 2], ['Grace', 2]]);
  assert.deepEqual(groupRows(makeTable('T', [['A', 'B'], ['x', .1], ['x', .2]]), 'A', 'sum', 'B').rows, [['x', .3]]);
  assert.deepEqual(columnsToRows(table, 'Church').rows.slice(0, 2), [['Hope', 'Month', 'Jan'], ['Hope', 'Count', 10]]);
  assert.deepEqual(move(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(move(['a', 'b'], 0, -1), ['a', 'b']);
  assert.deepEqual(table, before);
});
test('CSV text cannot start a formula', () => {
  const csv = toCsv(makeTable('T', [['a', 'b'], ['=1+1', '-5'], ['@x', 'say "hi"']]));
  assert.equal(csv, '\uFEFFa,b\r\n\'=1+1,-5\r\n\'@x,"say ""hi"""\r\n');
});
test('charts follow renamed columns and say when rows are left out', () => {
  const project = { ...sampleProject(), tables: [makeTable('Long', [['Name', 'N'], ...Array.from({ length: 60 }, (_, i) => ['r' + i, i])])] };
  const item = dataItem('chart', project.tables[0]);
  assert.equal(chartData(project, item).labels.length, 40);
  assert.match(chartData(project, item).title, /first 40 of 60 rows/);
  assert.equal(slideTable(project, dataItem('table', project.tables[0])).rows.at(-1)[0], '+ 48 more rows');
  assert.equal(chartData(project, { ...item, values: ['Gone'] }), null);
  const renamed = renameColumn({ ...project, slides: [{ notes: '', items: [item] }] }, 'Long', 'N', 'Visitors');
  assert.deepEqual(renamed.slides[0].items[0].values, ['Visitors']);
  assert.equal(chartData(renamed, renamed.slides[0].items[0]).series[0].values[2], 2);
});
test('a project file is restored, and unsafe or damaged files are refused', () => {
  const project = sampleProject(), saved = saveProject(project), again = openProject(saved);
  assert.deepEqual(again.tables, project.tables);
  assert.equal(again.slides[2].items[1].mark, 'Riverside');
  assert.deepEqual(again.slides[0].items[0], { ...project.slides[0].items[0], id: again.slides[0].items[0].id });
  assert.equal(again.look, 'plain');
  const change = edit => { const data = JSON.parse(saved); edit(data); return () => openProject(JSON.stringify(data)); };
  assert.throws(() => openProject('{}'), /not an Open Knots/);
  assert.throws(change(d => { d.media.i1 = { type: 'image/svg+xml', data: 'AAAA', w: 1, h: 1 }; }));
  assert.throws(change(d => { d.media.i1 = { type: 'image/png', data: '"><script>', w: 1, h: 1 }; }));
  assert.throws(change(d => { d.slides[0].items[0].x = '1in'; }));
  assert.throws(change(d => { d.slides[0].items[0] = { type: 'image', media: 'missing', x: 0, y: 0, w: 1, h: 1 }; }));
  assert.throws(change(d => { d.theme = 'constructor'; }));
  assert.throws(change(d => { d.slides[0].items[0].kind = 'constructor'; }));
  // Files from before the drawings have no look and no highlighted bar.
  const old = openProject(JSON.stringify({ ...JSON.parse(saved), look: undefined, theme: 'Aurora', slides: [{ notes: '', items: [dataItem('chart', project.tables[0])] }] }));
  assert.equal(old.look, 'plain');
  assert.equal(chartData(old, old.slides[0].items[0]).mark, -1);
});
test('the Excel file holds a named table, live charts and slide words', async () => {
  const project = sampleProject();
  project.tables = [{ name: "Pastor's / list", columns: ['Church & co', 'N', 'Day'], rows: [['<Hope>', 3, '2026-03-01'], ['=1+1', null, '2026-02-30']] }];
  project.slides[2].items[1] = dataItem('chart', project.tables[0]);
  const zip = await JSZip.loadAsync(await makeWorkbook(project, 'nodebuffer'));
  const read = path => zip.file(path).async('string');
  assert.match(await read('xl/workbook.xml'), /name="Pastor's list"/);
  assert.match(await read('xl/tables/table1.xml'), /ref="A1:C3".*name="Church &amp; co"/);
  const sheet = await read('xl/worksheets/sheet1.xml');
  assert.match(sheet, /<c r="C2" s="2"><v>46082<\/v>/);
  assert.doesNotMatch(sheet, /<f>/);
  assert.match(await read('xl/sharedStrings.xml'), /&lt;Hope&gt;.*=1\+1.*2026-02-30/);
  assert.match(await read('xl/charts/chart1.xml'), /<c:f>'Pastor''s list'!\$B\$2:\$B\$3<\/c:f>/);
  assert.match(await read('xl/drawings/drawing1.xml'), /Many churches, one story/);
});
test('the PowerPoint file keeps words editable and charts live', async () => {
  const zip = await JSZip.loadAsync(await makePowerPoint(sampleProject(), 'nodebuffer'));
  assert.match(await zip.file('ppt/slides/slide1.xml').async('string'), /Many churches, one story/);
  assert.match(await zip.file('ppt/charts/chart1.xml').async('string'), /<c:v>143<\/c:v>/);
  assert.ok(Object.keys(zip.files).some(path => path.startsWith('ppt/embeddings/') && path.endsWith('.xlsx')));
});
test('a membership slide adds up, and an unexplained gap is shown', () => {
  const typed = { opening: 1200, baptism: 31, in: 12, out: 9, death: 4, dropped: 11, missing: 6, records: -5 };
  const made = membership(typed);
  assert.deepEqual(made.grid.at(-1), ['Closing', 1208]);
  assert.equal(made.headline, 'Membership rose by 8 to 1,208');
  assert.match(made.summary, /Added 43\. Removed 30\. Record corrections -5/);
  assert.deepEqual(membershipValues(makeTable('M', made.grid)), typed);
  const gap = membership({ ...typed, closing: 1210 });
  assert.deepEqual(gap.grid.at(-2), ['Not explained', 2]);
  assert.match(gap.summary, /\+2 is not explained/);
  assert.deepEqual(membershipValues(makeTable('M', gap.grid)), { ...typed, closing: 1210 });
  assert.match(membership({ opening: 5, baptism: 1 }).summary, /Removed 0\./);
  assert.throws(() => membership({ opening: 5, death: -1 }), /without a minus/);
  assert.throws(() => membership({ opening: 5, death: 6 }), /below zero/);
  assert.throws(() => membership({ baptism: 6 }), /opening/);
  assert.equal(membershipValues(sampleProject().tables[0]), null);
});
test('the start to end chart says when its scale is cut or its figures do not add up', () => {
  const chart = grid => chartData({ tables: [makeTable('M', [['Line', 'N'], ...grid])] }, { table: 'M', kind: 'bridge', label: 'Line', values: ['N'], title: 'T' });
  const cut = chart([['a', 1200], ['b', 40], ['c', -10], ['d', 1230]]);
  assert.deepEqual(cut.bridge.bars.map(bar => [bar.from, bar.to]), [[0, 1200], [1200, 1240], [1240, 1230], [0, 1230]]);
  assert.equal(cut.title, 'T (scale starts at 1,180)');
  assert.equal(chart([['a', 10], ['b', 5], ['c', 15]]).title, 'T');
  assert.match(chart([['a', 10], ['b', 5], ['c', 18]]).title, /off by 3/);
  assert.equal(chart([['a', 10], ['b', 5]]), null);
  assert.equal(chart([['a', 10], ['b', -15], ['c', 1]]), null);
});
test('new figures keep the design and mark slides whose words may be wrong', () => {
  const project = sampleProject(), name = project.tables[0].name;
  project.slides.push({ notes: 'We were 143 last quarter', items: [] }, { notes: '', items: [] });
  const next = makeTable('New', [['Church', 'Sabbath School', 'Q4 worship'], ['Hope', 70, 125]]);
  assert.deepEqual(lostColumns(project, name, next), ['Worship service']);
  const changed = replaceTable(project, name, next, { 'Worship service': 'Q4 worship' });
  assert.equal(changed.tables[0].name, name);
  assert.deepEqual(chartData(changed, changed.slides[2].items[1]).series.map(s => s.values), [[125]]);
  assert.deepEqual(changed.slides.map(s => s.check === true), [false, true, true, true, false, false, true, false]);
  assert.deepEqual(openProject(saveProject(changed)).slides.map(s => s.check === true), [false, true, true, true, false, false, true, false]);
  // A column that turned into words would leave an empty chart, so it counts as lost.
  assert.deepEqual(lostColumns(project, name, makeTable('New', [['Church', 'Sabbath School', 'Worship service'], ['Hope', 70, 'n/a']])), ['Worship service']);
});
test('the membership chart stays live in Excel and PowerPoint', async () => {
  const made = membership({ opening: 1200, baptism: 31, dropped: 11 }), table = makeTable("Pastor's", made.grid);
  const project = { ...sampleProject(), tables: [table], slides: [{ notes: '', items: [dataItem('chart', table, { kind: 'bridge' })] }] };
  const book = await JSZip.loadAsync(await makeWorkbook(project, 'nodebuffer'));
  const steps = await book.file('xl/worksheets/sheet2.xml').async('string'), chart = await book.file('xl/charts/chart1.xml').async('string');
  assert.match(steps, /<c r="B4"><f>MIN\(F3,F4\)<\/f><v>1220<\/v>/);
  assert.match(steps, /'Pastor''s'!B4/);
  assert.match(chart, /'Steps 1'!\$C\$2:\$C\$5/);
  assert.match(chart, /<c:min val="1180"\/>/);
  assert.match(await book.file('xl/workbook.xml').async('string'), /Pastor's.*Steps 1.*Slide 1/);
  const deck = await JSZip.loadAsync(await makePowerPoint(project, 'nodebuffer'));
  assert.match(await deck.file('ppt/charts/chart' + Object.keys(deck.files).map(f => f.match(/^ppt\/charts\/chart(\d+)\.xml$/)?.[1]).find(Boolean) + '.xml').async('string'), /stacked[\s\S]*<a:noFill\/>/);
});
test('copied tables paste as cells and cannot start a formula or markup', () => {
  const { text, html } = toClipboard(makeTable('T', [['a', 'b'], ['=1+1', -5], ['<b>\n&', 'x\ty']]));
  assert.equal(text, "a\tb\n'=1+1\t-5\n<b> &\tx y");
  assert.equal(html, "<table><tr><th>a</th><th>b</th></tr><tr><td>'=1+1</td><td>-5</td></tr><tr><td>&lt;b&gt;<br>&amp;</td><td>x\ty</td></tr></table>");
});
test('a table keeps its connected file through new figures and a restart', () => {
  const project = sampleProject(), name = project.tables[0].name;
  project.tables[0].link = 'i1abc';
  const next = replaceTable(project, name, makeTable('Other', [['Church', 'Worship service'], ['Hope', 1]]));
  assert.equal(openProject(saveProject(next)).tables[0].link, 'i1abc');
  next.tables[0].link = '__proto__';
  assert.equal(openProject(saveProject(next)).tables[0].link, undefined);
});
test('caption files are read, and anything else is refused', () => {
  assert.equal(readCaptions('\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\nHello, all\r\n'), 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.500\nHello, all');
  assert.equal(readCaptions('WEBVTT\n\n00:01.000 --> 00:02.000\nHi'), 'WEBVTT\n\n00:01.000 --> 00:02.000\nHi');
  assert.throws(() => readCaptions('<script>'), /not a caption/);
});

test('a presentation opens again with the same names, blank rows and items', () => {
  const project = sampleProject();
  project.tables = [makeTable('Codes', [['1,000', 'B'], ['x', 1], [null, null], ['y', 2]], true)];
  project.slides = [{ notes: '', items: [{ ...dataItem('chart', project.tables[0]), label: 'B', values: ['1,000'] }] }];
  const back = openProject(saveProject(project));
  assert.deepEqual([back.tables[0].columns, back.tables[0].rows.length, back.slides[0].items[0].values], [['1,000', 'B'], 3, ['1,000']]);
  const full = { ...project, slides: [{ notes: '', items: Array.from({ length: MAX_ITEMS }, (_, i) => ({ ...project.slides[0].items[0], id: 'i' + i })) }] };
  assert.equal(openProject(saveProject(full)).slides[0].items.length, MAX_ITEMS);
  const damaged = JSON.parse(saveProject(project));
  damaged.tables[0].rows[0][0] = {};
  assert.throws(() => openProject(JSON.stringify(damaged)), /damaged/);
});
test('odd pasted text, long headings and CSV round trips stay as written', () => {
  assert.deepEqual(parseDelimited('"Name\nand place";Count\nHope;3'), [['Name\nand place', 'Count'], ['Hope', '3']]);
  const phones = makeTable('P', [['Phone'], ['+63 917']]);
  assert.deepEqual(makeTable('P', parseDelimited(toCsv(phones))).rows, phones.rows);
  assert.ok(makeTable('x'.repeat(30) + '😀 rest', [['A'], ['1']]).name.isWellFormed());
});
test('a closing figure typed by hand is kept, and one that follows is worked out again', () => {
  const made = makeTable('M', membership({ opening: 100, baptism: 5 }).grid);
  assert.equal(membershipValues(made).closing, undefined);
  const typed = { ...made, rows: made.rows.with(-1, [made.rows.at(-1)[0], 9999]) };
  assert.equal(membershipValues(typed).closing, 9999);
});
test('every table has its own sheet name', () => {
  const tables = ['Visits / Calls', 'Q1/2026', 'Q1:2026', '???', 'History', 'y'.repeat(30) + '😀'].map(name => ({ name }));
  const names = sheetNames(tables);
  assert.deepEqual(names.slice(0, 5), ['Visits Calls', 'Q1 2026', 'Q1 2026 2', 'Table 4', 'History data']);
  assert.ok(names[5].length <= 31 && names[5].isWellFormed());
});
test('a PowerPoint chart keeps blanks, zeros and labels, also behind Edit Data', async () => {
  const project = sampleProject();
  project.tables = [makeTable('T', [['Church', 'A', 'B'], ['Hope\u000B', 1, 0], ['Grace', null, 5], ['Faith', -4, 2]], true)];
  project.slides = [{ notes: 'one\u0001two', items: [{ ...dataItem('chart', project.tables[0]), kind: 'line', values: ['A', 'B'] },
    { id: 'w', type: 'text', text: 'Line\u000Bnext', x: 1, y: 1, w: 3, h: 1, size: 20, font: 'Arial', color: 'accent', align: 'left', bold: false, italic: false, effect: 'outline' }] }];
  const deck = await JSZip.loadAsync(await makePowerPoint(project, 'nodebuffer')), text = pattern => deck.file(pattern)[0].async('string');
  const chart = await text(/charts\/chart\d+\.xml$/), values = chart.match(/<c:val>.*?<\/c:val>/s)[0];
  assert.match(chart, /dispBlanksAs val="gap"/);
  assert.deepEqual([...values.matchAll(/idx="(\d)"><c:v>([^<]*)/g)].map(m => [m[1], m[2]]), [['0', '1'], ['2', '-4']]);
  const book = await JSZip.loadAsync(await deck.file(/embeddings\/.*xlsx$/)[0].async('nodebuffer')), sheet = await book.file('xl/worksheets/sheet1.xml').async('string');
  assert.match(sheet, /<c r="C2"><v>0<\/v>/);
  assert.match(sheet, />Grace</);
  assert.doesNotMatch(sheet, /r="B3"/);
  for (const part of [await text(/slides\/slide1\.xml$/), await text(/notesSlides\/notesSlide1\.xml$/), chart, sheet]) assert.doesNotMatch(part, /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);
  assert.match(await text(/slides\/slide1\.xml$/), /<\/a:ln><a:noFill\/>/);
});
test('things past the edge of a slide keep their places in Excel', async () => {
  const project = sampleProject(), item = { ...project.slides[0].items.find(x => x.type === 'text'), x: -3, y: 1 };
  project.slides = [{ notes: '', items: [item, { ...item, id: 'z', x: 1 }] }];
  const zip = await JSZip.loadAsync(await makeWorkbook(project, 'nodebuffer')), drawing = await zip.file('xl/drawings/drawing1.xml').async('string');
  const left = [...drawing.matchAll(/<xdr:col>(\d+)<\/xdr:col><xdr:colOff>(\d+)/g)].map(m => Math.round((m[1] * 609600 + +m[2]) / 914400 * 10) / 10);
  assert.deepEqual(left, [3.2, .2, 4.2]);
});

test('a control character pasted into the Studio title does not damage the PowerPoint file', async () => {
  const slide = { key: 'baptism', values: null, total: null, partial: false, compare: '' };
  const blob = await makeDeck([slide], { title: 'Line one\u000bLine two', label: 'Church', period: '2026 Q3', status: 'Draft', theme: 'Paper', style: 'Bars' }, {});
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  for (const file of Object.values(zip.files)) if (/\.(xml|rels)$/.test(file.name)) {
    assert.doesNotMatch(await file.async('string'), /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/, file.name);
  }
});

test('one copied column of figures with commas stays one column', () => {
  assert.deepEqual(makeTable('T', parseDelimited('Members\r\n1,234\r\n950\r\n12,000\r\n')).rows, [[1234], [950], [12000]]);
  assert.deepEqual(makeTable('T', parseDelimited('Jan,Feb\n1,234\n2,345')).columns, ['Jan', 'Feb']);
  assert.deepEqual(makeTable('T', parseDelimited('Church\nHope, North\n1,234')).columns, ['Church', 'Column 2']);
});

test('cells a total leaves out are counted', () => {
  assert.equal(notNumbers(makeTable('T', [['A', 'B'], ['x', 5], ['x', '₱1,200'], ['y', null], ['y', '1 234']]), 'B'), 2);
});

test('suggested headlines are true of the figures, and none is offered when there is nothing sure to say', () => {
  const say = (grid, more) => headlines(chartData({ tables: [makeTable('T', grid)] }, { type: 'chart', table: 'T', kind: 'column', label: grid[0][0], values: grid[0].slice(1, 2), ...more }));
  assert.deepEqual(say([['Church', 'Visitors'], ['Hope', 12], ['Grace', 30], ['Hill', null]]),
    ['Grace is highest in Visitors with 30', 'Grace is 18 ahead of Hope', 'Visitors: from 12 in Hope to 30 in Grace']);
  assert.deepEqual(say([['Quarter', 'Members'], ['2025 Q1', 100], ['2025 Q2', 130], ['2025 Q3', 90]]), ['Members fell from 100 in 2025 Q1 to 90 in 2025 Q3', 'Members: down by 10']);
  // A tie has no winner, and a total needs every figure.
  assert.deepEqual(say([['Church', 'Visitors'], ['Hope', 12], ['Grace', 12]]), ['Visitors: 24 in total']);
  assert.deepEqual(say([['Church', 'Visitors'], ['Hope', 12]]), []);
  assert.deepEqual(say([['Church', 'A', 'B'], ['Hope', 12, 3], ['Grace', 1, 2]], { values: ['A', 'B'] }), []);
});
test('another layout keeps every word, figure and picture, inside the slide', () => {
  const project = sampleProject();
  project.media = { i1: { name: 'a', type: 'image/png', data: 'AAAA', w: 400, h: 300 } };
  project.slides.push({ notes: '', items: [{ ...project.slides[0].items[1], text: 'A picture' }, { id: 'x', type: 'image', media: 'i1', alt: '', x: 1, y: 1, w: 4, h: 3 }] });
  for (const slide of project.slides) {
    const found = arrangements(project, slide), kept = items => items.filter(x => x.type !== 'art').map(x => x.text ?? x.media ?? x.kind + x.table + x.mark).sort();
    assert.ok(found.length >= 3);
    for (const { name, items } of found) {
      assert.deepEqual(kept(items), kept(slide.items), name);
      for (const x of items) assert.ok(x.x >= -.001 && x.y >= -.001 && x.x + x.w <= 13.334 && x.y + x.h <= 7.501, name + ' ' + x.type);
      const texts = items.filter(x => x.type === 'text');
      texts.forEach((a, i) => texts.slice(i + 1).forEach(b => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y + .01 || b.y + b.h <= a.y + .01, name + ': words overlap')));
      items.filter(x => x.type === 'image').forEach(x => assert.ok(Math.abs(x.w / x.h - 4 / 3) < .001));
    }
  }
  assert.deepEqual(arrangements(project, { items: [] }), []);
});
test('drawings, counted dots and a highlighted bar reach PowerPoint and Excel', async () => {
  const project = sampleProject();
  for (const kind of ['tiles', 'gathering', 'cord']) project.slides.push({ notes: '', items: LAYOUTS.Quote(null, kind) });
  const zip = await JSZip.loadAsync(await makePowerPoint(project, 'nodebuffer')), one = await zip.file('ppt/slides/slide1.xml').async('string');
  assert.match(one, /<p:grpSp>.*name="Open Knots gathering accent bg"/s);
  assert.match(await zip.file('ppt/slides/slide2.xml').async('string'), /name="Open Knots plain accent bg"/);
  assert.match(await zip.file('ppt/slides/slide' + project.slides.length + '.xml').async('string'), /name="Open Knots cord accent second".*<a:cubicBezTo>/s);
  assert.doesNotMatch(one, /drawn-\d/);
  const chart = await zip.file(/^ppt\/charts\/chart\d+\.xml$/)[0].async('string');
  assert.equal(chart.match(/<c:dPt>/g).length, 4);
  const accent = palette(project.theme).accent.slice(1).toUpperCase();
  assert.ok(chart.includes(accent));
  const book = await JSZip.loadAsync(await makeWorkbook(project, 'nodebuffer'));
  assert.match(await book.file('xl/charts/chart1.xml').async('string'), new RegExp('<c:dPt><c:idx val="2"/>.*' + accent));
  const dots = await book.file('xl/drawings/drawing4.xml').async('string');
  assert.match(dots, /Open Knots people.*Riverside.*143.*Each dot stands for 1</s);
  for (const xml of [one, dots]) { const ids = [...xml.matchAll(/cNvPr id="(\d+)"/g)].map(x => x[1]); assert.equal(new Set(ids).size, ids.length); }
});

test('slides made from a table say only what its figures prove, and sample words are left out of files', () => {
  const words = (name, grid) => deckFrom({ look: 'cord' }, makeTable(name, grid)).map(slide => slide.items.filter(x => x.type === 'text').map(x => x.text));
  const churches = words('Third quarter', [['Church', 'Visitors', 'Baptisms'], ['Hope', 12, 3], ['Grace', 30, 3]]);
  assert.deepEqual(churches.map(x => x[0]), ['Third quarter', '30', 'Grace is highest in Visitors with 30', 'Baptisms: 6 in total', 'Visitors: 42 in total', 'What the figures ask of us']);
  assert.equal(churches[1][1], 'Visitors, the highest: Grace');
  assert.deepEqual(words('Members', [['Quarter', 'Members'], ['2025 Q1', 100], ['2025 Q2', 130]])[1], ['130', 'Members in 2025 Q2']);
  // A long table is drawn in part, so nothing is called the highest.
  const long = deckFrom({ look: 'cord' }, makeTable('Long', [['Church', 'N'], ...Array.from({ length: 60 }, (_, i) => ['c' + i, i])]));
  assert.ok(!long.some(slide => slide.items.some(x => x.mark || /highest/.test(x.text))));
  assert.deepEqual(deckFrom({ look: 'cord' }, makeTable('Names', [['A', 'B'], ['x', 'y']])), []);
  const project = sampleProject();
  assert.ok(!project.slides.flatMap(slide => slide.items).some(isSample));
  project.slides.push({ notes: '', items: LAYOUTS.Title(null, 'cord') });
  assert.deepEqual(finished(project).slides.at(-1).items.map(x => x.type), ['art']);
  assert.equal(finished(project).slides[2].items.length, project.slides[2].items.length);
});

test('new words go where they cover the least', () => {
  const box = (x, y, w, h) => ({ x, y, w, h }), clear = (spot, w, h, i) => spot.x >= i.x + i.w || spot.x + w <= i.x || spot.y >= i.y + i.h || spot.y + h <= i.y;
  assert.deepEqual(freeSpot([], 6, 1), { x: .7, y: .6 });
  for (const items of [[box(.7, .6, 11.9, 1.2)], [box(0, 0, 13.333, 5)], [box(0, 0, 6.5, 7.5)]]) {
    const spot = freeSpot(items, 6, 1);
    assert.ok(clear(spot, 6, 1, items[0]) && spot.x + 6 <= 13.333 && spot.y + 1 <= 7.5);
  }
});

test('new words can be read on a color block, and long words get smaller until they fit', () => {
  const side = { type: 'art', kind: 'block', color: 'accent', ground: 'bg', x: 0, y: 0, w: 4.7, h: 7.5 }, words = { id: 'w', type: 'text', x: .7, y: 1, w: 3.5, h: 1, size: 40, bold: true, text: 'Hope' };
  const wide = { ...words, w: 11.9, color: 'ink', text: 'Your headline' }, on = settled([side, { x: 4.8, y: 0, w: 8.5, h: 7.5 }], wide), off = settled([], wide);
  assert.ok(on.color === 'bg' && on.x + on.w <= 4.7 && tall(on.text, on.size, on.w, true) <= 7);
  assert.deepEqual([off.color, off.w], ['ink', 11.9]);
  assert.equal(sizeFor([words], words), 40);
  const long = { ...words, text: 'many words '.repeat(12).trim() }, under = { id: 'u', x: .7, y: 4, w: 3, h: 1 };
  const size = sizeFor([long, under], long);
  assert.ok(size < 40 && size >= 12 && tall(long.text, size, long.w, true) <= 3);
  assert.equal(sizeFor([long, { ...under, x: 9 }], long) > size, true);
});
test('a dashboard figure is never a wrong total', () => {
  const seen = (rows, more = {}) => { const table = makeTable('T', rows); return figureOf(chartData({ tables: [table] }, { ...dataItem('chart', table), kind: 'number', ...more })); };
  assert.deepEqual(seen([['Church', 'Members'], ['Hope', 10], ['Grace', 5]]), { value: 15, note: 'Total of 2 rows' });
  assert.deepEqual(seen([['Church', 'Members'], ['Hope', 10], ['Grace', null], ['Hill', 5]]), { value: 15, note: 'Total of 2 of 3 rows' });
  assert.deepEqual(seen([['Church', 'Members'], ['Hope', 10], ['Grace', 5]], { mark: 'Grace' }), { value: 5, note: 'Grace' });
  assert.deepEqual(seen([['Church', 'Attendance %'], ['Hope', 70], ['Grace', 80]]), { value: 80, note: 'Highest: Grace' });
  assert.deepEqual(seen([['Quarter', 'Members'], ['2025 Q1', 100], ['2025 Q2', 104]]), { value: 104, note: '2025 Q2' });
  // A long table is drawn in part and still added up whole.
  assert.equal(seen([['Church', 'Members'], ...Array.from({ length: 60 }, (_, i) => ['C' + i, 1])]).value, 60);
});
test('clicks bring things on in order, survive saving and reach PowerPoint', async () => {
  const project = sampleProject(), slide = project.slides[2], chart = slide.items.find(x => x.type === 'chart'), words = slide.items.filter(x => x.type === 'text');
  Object.assign(chart, { step: 1, build: 'each' }); words[1].step = 2;
  assert.deepEqual(clicks(project, slide).map(c => c.row ?? 'words'), [0, 1, 2, 3, 'words']);
  const again = openProject(saveProject({ ...project, motion: 'still' }));
  assert.equal(again.motion, 'still');
  assert.deepEqual(clicks(again, again.slides[2]).length, 5);
  chart.build = 'light';
  assert.deepEqual(clicks(project, slide).map(c => c.light ?? false), [true, false]);
  assert.equal(clicks(project, { items: [{ ...chart, mark: undefined }] }).length, 0);
  chart.build = 'odd'; words[1].step = -4;
  const cleaned = openProject(saveProject(project)).slides[2].items;
  assert.deepEqual(cleaned.map(x => [x.step, x.build]).filter(x => x[0] || x[1]), [[1, undefined]]);
  delete chart.build; words[1].step = 2;
  const read = async p => (await JSZip.loadAsync(await makePowerPoint(p, 'nodebuffer'))).file('ppt/slides/slide3.xml').async('string'), page = await read(project);
  const aims = [...page.matchAll(/filter="fade".*?spid="(\d+)"/g)].map(x => x[1]);
  assert.equal(aims.length, 2);
  assert.match(page, new RegExp('<p:graphicFrame>\\s*<p:nvGraphicFramePr>\\s*<p:cNvPr id="' + aims[0] + '"'));
  assert.match(page, new RegExp('<p:sp><p:nvSpPr><p:cNvPr id="' + aims[1] + '"(?:(?!</p:sp>).)*' + words[1].text.slice(0, 12), 's'));
  assert.doesNotMatch(await read({ ...project, motion: 'still' }), /<p:transition/);
});
test('percentages and amounts become figures, and a mixed column stays as written', () => {
  const read = (...values) => { const t = figured(makeTable('T', [['Church', 'Rate'], ...values.map((v, i) => ['C' + i, v])])); return [t.columns[1], ...t.rows.map(row => row[1])]; };
  assert.deepEqual(read('25%', '7.5 %', null, '-3%'), ['Rate (%)', 25, 7.5, null, -3]);
  assert.deepEqual(read('₱1,200', 'PHP 80.50', '-₱5'), ['Rate (₱)', 1200, 80.5, -5]);
  assert.deepEqual(read('+12', '−4', '0'), ['Rate', 12, -4, 0]);
  // Two currencies, a missing sign, a word, telephone numbers and codes are not one column of figures.
  for (const odd of [['₱5', '$5'], ['25%', '30'], ['25%', 'about 30%'], ['+639170000000', '+639170000001'], ['007', '25%'], ['1,2%', '3%'], ['₱5%', '₱6%']]) assert.deepEqual(read(...odd).slice(1).map(String), odd, odd.join());
  assert.equal(figured(makeTable('T', [['A', 'Share %'], ['x', '5%']])).columns[1], 'Share %');
});
test('nothing claims a total for a column of percentages', () => {
  const table = figured(makeTable('Rates', [['Church', 'Attendance'], ['Hope', '70%'], ['Grace', '80%']]));
  assert.ok(!headlines(chartData({ tables: [table] }, dataItem('chart', table))).some(line => line.includes('total')));
  assert.ok(!deckFrom({ look: 'plain' }, table).flatMap(s => s.items).some(x => x.kind === 'people'));
});
test('a video loses its place, date and phone, and nothing else moves', () => {
  const word = text => [...text].map(c => c.charCodeAt(0)), box = (kind, ...parts) => { const inside = parts.flat(), size = inside.length + 8; return [size >> 24, size >> 16, size >> 8, size, ...word(kind), ...inside]; };
  const bytes = Uint8Array.from([box('ftyp', word('isom')), box('moov', box('mvhd', [0, 0, 0, 0, 9, 9, 9, 9, 8, 8, 8, 8, 0, 0, 3, 232], word('KEEPTIME')), box('trak', box('udta', word('SECRETNAME')), box('stbl', word('KEEPTABLE'))), box('meta', word('+14.5995+120.9842/'))), box('uuid', word('SECRETXMP')), box('mdat', word('KEEPudtaPICTURE'))].flat());
  const words = value => String.fromCharCode(...value), plain = plainVideo(bytes);
  assert.equal(plain.length, bytes.length);
  assert.doesNotMatch(words(plain), /SECRET|14\.5995|\x09\x09/);
  for (const kept of ['KEEPTIME', 'KEEPTABLE', 'KEEPudtaPICTURE']) assert.equal(words(plain).indexOf(kept), words(bytes).indexOf(kept));
  assert.match(words(bytes), /SECRETNAME/);
  // A damaged size stops the reading instead of running on.
  assert.deepEqual(plainVideo(Uint8Array.from([0, 0, 0, 2, ...word('udta'), 1])), Uint8Array.from([0, 0, 0, 2, ...word('udta'), 1]));
});

test('downloads carry the mark, and the template says how to fill it in', async () => {
  const book = await JSZip.loadAsync(await makeWorkbook(templateBook(DAY_TEMPLATE), 'nodebuffer')), deck = await JSZip.loadAsync(await makePowerPoint(sampleProject(), 'nodebuffer'));
  assert.ok(book.file('xl/media/open-knots.png')); assert.match(await book.file('xl/workbook.xml').async('string'), /name="Data".*name="About"/);
  const words = await book.file('xl/sharedStrings.xml').async('string');
  for (const [column] of STANDARD) assert.ok(words.includes(column), column);
  assert.match(await book.file('xl/worksheets/sheet1.xml').async('string'), /<dataValidation type="list"[^>]*sqref="C2:C5000"><formula1>"Church,/);
  const layouts = await Promise.all(deck.file(/slideLayouts\/slideLayout\d+\.xml$/).map(file => file.async('string')));
  assert.ok(layouts.some(x => x.includes('<p:pic>')), 'the mark is on the layout, not among the user’s own things');
});
test('a title above the headings is left out, and a table without one stays whole', () => {
  assert.equal(headingRow([['Attendance 2026'], [], ['Church', 'People'], ['Hope', 10], ['Grace', 20]]), 2);
  assert.equal(headingRow([['Church', 'People'], ['Hope', 10]]), 0);
  assert.equal(headingRow([['Church'], ['Hope', 10], ['Grace', 20]]), 0);
  assert.equal(headingRow([['Only one'], ['column'], ['here']]), 0);
});
