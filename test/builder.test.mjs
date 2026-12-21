import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseDelimited, makeTable, cellValue, toCsv, sortRows, filterRows, groupRows, columnsToRows, move } from '../web/table.mjs';
import { sampleProject, saveProject, openProject, chartData, dataItem, renameColumn, slideTable } from '../web/project.mjs';
import { makeWorkbook, makePowerPoint } from '../web/office.mjs';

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
  assert.equal(again.slides[1].items[1].values.length, 2);
  const change = edit => { const data = JSON.parse(saved); edit(data); return () => openProject(JSON.stringify(data)); };
  assert.throws(() => openProject('{}'), /not an Open Knots/);
  assert.throws(change(d => { d.media.i1 = { type: 'image/svg+xml', data: 'AAAA', w: 1, h: 1 }; }));
  assert.throws(change(d => { d.media.i1 = { type: 'image/png', data: '"><script>', w: 1, h: 1 }; }));
  assert.throws(change(d => { d.slides[0].items[0].x = '1in'; }));
  assert.throws(change(d => { d.slides[0].items[0] = { type: 'image', media: 'missing', x: 0, y: 0, w: 1, h: 1 }; }));
  assert.throws(change(d => { d.theme = 'constructor'; }));
});
test('the Excel file holds a named table, live charts and slide words', async () => {
  const project = sampleProject();
  project.tables = [{ name: "Pastor's / list", columns: ['Church & co', 'N', 'Day'], rows: [['<Hope>', 3, '2026-03-01'], ['=1+1', null, '2026-02-30']] }];
  project.slides[1].items[1] = dataItem('chart', project.tables[0]);
  const zip = await JSZip.loadAsync(await makeWorkbook(project, 'nodebuffer'));
  const read = path => zip.file(path).async('string');
  assert.match(await read('xl/workbook.xml'), /name="Pastor's list"/);
  assert.match(await read('xl/tables/table1.xml'), /ref="A1:C3".*name="Church &amp; co"/);
  const sheet = await read('xl/worksheets/sheet1.xml');
  assert.match(sheet, /<c r="C2" s="2"><v>46082<\/v>/);
  assert.doesNotMatch(sheet, /<f>/);
  assert.match(await read('xl/sharedStrings.xml'), /&lt;Hope&gt;.*=1\+1.*2026-02-30/);
  assert.match(await read('xl/charts/chart1.xml'), /<c:f>'Pastor''s list'!\$B\$2:\$B\$3<\/c:f>/);
  assert.match(await read('xl/drawings/drawing1.xml'), /A story worth sharing/);
});
test('the PowerPoint file keeps words editable and charts live', async () => {
  const zip = await JSZip.loadAsync(await makePowerPoint(sampleProject(), 'nodebuffer'));
  assert.match(await zip.file('ppt/slides/slide1.xml').async('string'), /A story worth sharing/);
  assert.match(await zip.file('ppt/charts/chart1.xml').async('string'), /<c:v>143<\/c:v>/);
  assert.ok(Object.keys(zip.files).some(path => path.startsWith('ppt/embeddings/') && path.endsWith('.xlsx')));
});
