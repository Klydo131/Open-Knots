import { headingRow, makeTable, MAX_ROWS, MAX_COLUMNS, uniqueName } from './table.mjs';
import { chartColors, chartData, describe, drawing, newId, onBox, palette, slideTable, HEIGHT, LOOKS, MAX_ITEMS, MAX_SERIES, WIDTH } from './project.mjs';
import { THINGS, readRoad } from './road.mjs';
import { ARTS } from './art.mjs';
import { MADE, MARK } from './comfort.mjs';

// PowerPoint and Excel files. JSZip and PptxGenJS come from the vendored powerpoint.js.
const hex = color => color.slice(1).toUpperCase();
// Backgrounds of files saved before the colors changed, so that they open in the same theme.
const BEFORE = { Palm: '0B3D2E', Marigold: 'F9B91F', Lagoon: 'DCEFEE', Dawn: '5B1A4A', Aurora: '09162F', Ember: '26122B', Iris: '160F3C', Paper: 'FFFFFF' };
const labelled = data => data.labels.length * data.series.length <= 12;
// Office draws steps as stacked columns: an invisible one lifts each change to where the last one ended.
const stacks = ({ bridge }) => [['Base', bar => bar.total ? 0 : Math.min(bar.from, bar.to)], ['Total', bar => bar.total ? bar.to : 0],
  ['Added', bar => bar.total ? 0 : Math.max(0, bar.to - bar.from)], ['Removed', bar => bar.total ? 0 : Math.max(0, bar.from - bar.to)]]
  .map(([name, size], i) => ({ name, at: i + 1, values: bridge.bars.map(bar => Number(size(bar).toPrecision(15))) }));
const stackColors = colors => [null, colors.series[0], colors.series[2], colors.series[1]];

// Characters that XML cannot hold would make Office call the whole file damaged.
export const plain = value => value.toWellFormed().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
const cleaned = value => typeof value === 'string' ? plain(value) : Array.isArray(value) ? value.map(cleaned)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, x]) => [key, cleaned(x)])) : value;

// PptxGenJS changes the series it is given, so it gets a copy. It also leaves gaps in the workbook behind each chart: zeros, blanks and empty labels are lost, and a missing
// figure is stored as an empty number. Each chart gets a small workbook written here, so Edit Data shows the same figures.
export async function writeDeck(ppt, charts, outputType = 'blob', drawn = [], waits = [], fade = false) {
  const deck = await JSZip.loadAsync(await ppt.write({ outputType: 'arraybuffer', compression: true }));
  const inOrder = pattern => deck.file(pattern).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const books = inOrder(/^ppt\/embeddings\/.*\.xlsx$/);
  // Outlined letters stay open instead of being filled with the background color, which LibreOffice shows as nothing.
  for (const [n, file] of inOrder(/^ppt\/slides\/slide\d+\.xml$/).entries()) {
    // PptxGenJS can give a video the number of another shape, so the shapes are numbered again before a click names one.
    let id = 1, page = (await file.async('string')).replace(/<p:cNvPr id="\d+" name="(?!")/g, () => `<p:cNvPr id="${++id}" name="`);
    const shapes = [...page.matchAll(/<p:cNvPr id="(\d+)" name="(?:drawn-(\d+)")?/g)].slice(1).map(([, own, i]) => i ? /id="(\d+)"/.exec(drawn[i])[1] : own);
    page = page.replace(/(<a:rPr[^>]*><a:ln .*?<\/a:ln>)<a:solidFill>.*?<\/a:solidFill>/g, '$1<a:noFill/>')
    .replace(/<p:sp>(?:(?!<\/p:sp>).)*? name="drawn-(\d+)"(?:(?!<\/p:sp>).)*<\/p:sp>/gs, (_, i) => drawn[i]);
    deck.file(file.name, page.replace('</p:sld>', (fade ? '<p:transition spd="med"><p:fade/></p:transition>' : '') + timing(waits[n]?.map(at => shapes[at]) ?? [], page) + '</p:sld>'));
  }
  for (const [i, file] of inOrder(/^ppt\/charts\/chart\d+\.xml$/).entries()) {
    deck.file(file.name, (await file.async('string')).replace(/<c:pt idx="\d+"><c:v><\/c:v><\/c:pt>/g, '').replace('<c:roundedCorners val="1"/>', '<c:roundedCorners val="0"/>'));
    deck.file(books[i].name, await chartBook(charts[i]));
  }
  return deck.generateAsync({ type: outputType, compression: 'DEFLATE', mimeType: packageTypes + 'presentationml.presentation' });
}
// Each shape fades in on a click of its own, written the way PowerPoint writes it.
function timing(ids, page) {
  if (!ids.length) return '';
  let id = 2;
  const node = (more, inner, start = 0) => `<p:par><p:cTn id="${++id}"${more} fill="hold"><p:stCondLst><p:cond delay="${start}"/></p:stCondLst><p:childTnLst>${inner()}</p:childTnLst></p:cTn></p:par>`;
  const words = shape => page.includes(`<p:sp><p:nvSpPr><p:cNvPr id="${shape}"`), chart = shape => new RegExp(`<p:graphicFrame>\\s*<p:nvGraphicFramePr>\\s*<p:cNvPr id="${shape}"(?:(?!</p:graphicFrame>).)*<c:chart`, 's').test(page);
  const aim = shape => `<p:tgtEl><p:spTgt spid="${shape}"/></p:tgtEl>`;
  const clicks = ids.map(shape => node('', () => node('', () => node(` presetID="10" presetClass="entr" presetSubtype="0"${words(shape) || chart(shape) ? ' grpId="0"' : ''} nodeType="clickEffect"`, () =>
    `<p:set><p:cBhvr><p:cTn id="${++id}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${aim(shape)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
    + `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${++id}" dur="500"/>${aim(shape)}</p:cBhvr></p:animEffect>`)), 'indefinite')).join('');
  const builds = ids.map(shape => words(shape) ? `<p:bldP spid="${shape}" grpId="0"/>` : chart(shape) ? `<p:bldGraphic spid="${shape}" grpId="0"><p:bldAsOne/></p:bldGraphic>` : '').join('');
  const turn = (tag, event) => `<p:${tag}><p:cond evt="${event}" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:${tag}>`;
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${clicks}</p:childTnLst></p:cTn>${turn('prevCondLst', 'onPrev')}${turn('nextCondLst', 'onNext')}</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${builds ? `<p:bldLst>${builds}</p:bldLst>` : ''}</p:timing>`;
}
function chartBook(series) {
  const book = new JSZip(), cell = (value, c, r) => value === null || value === '' ? '' : typeof value === 'number' ? `<c r="${letters(c)}${r}"><v>${value}</v></c>`
    : `<c r="${letters(c)}${r}" t="inlineStr"><is><t xml:space="preserve">${cellXml(value)}</t></is></c>`;
  const rows = [['', ...series.map(s => s.name)], ...series[0].labels.map((label, i) => [label, ...series.map(s => s.values[i])])];
  book.file('xl/worksheets/sheet1.xml', head + `<worksheet xmlns="${main}"><sheetData>${rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, c, r + 1)).join('')}</row>`).join('')}</sheetData></worksheet>`);
  book.file('xl/workbook.xml', head + `<workbook xmlns="${main}" xmlns:r="${office}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  book.file('xl/_rels/workbook.xml.rels', relations([['worksheet', 'worksheets/sheet1.xml']]));
  book.file('_rels/.rels', relations([['officeDocument', 'xl/workbook.xml']]));
  book.file('[Content_Types].xml', head + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="${packageTypes}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${packageTypes}spreadsheetml.worksheet+xml"/></Types>`);
  return book.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function makePowerPoint({ media, ...rest }, outputType = 'blob') {
  const project = { ...cleaned(rest), media };
  const ppt = new PptxGenJS(), charts = [], drawn = [], waits = [];
  const colors = palette(project.theme), ink = hex(colors.ink);
  ppt.layout = 'LAYOUT_WIDE';
  ppt.author = ppt.company = 'Open Knots';
  ppt.title = project.title || 'Presentation';
  // On the master, so the mark is on every slide, behind what the user made and out of the way of editing.
  ppt.defineSlideMaster({ title: MADE, objects: [{ image: { x: WIDTH - .36, y: HEIGHT - .36, w: .24, h: .24, data: 'image/png;base64,' + MARK } }] });
  for (const slide of project.slides) {
    let shapes = 0, made = 0;
    const steps = [];
    waits.push(steps);
    const page = ppt.addSlide({ masterName: MADE });
    page.background = { color: hex(colors.bg) };
    for (const item of slide.items) {
      const place = { x: item.x, y: item.y, w: item.w, h: item.h };
      const altText = describe(project, item);
      if ((item.type === 'chart' && !chartData(project, item)) || (item.type === 'table' && !slideTable(project, item))) continue;
      // A chart that is complete before its highlight comes stands there from the start.
      if (item.step && item.build !== 'light') steps.push([item.step, made]);
      made++;
      if (item.type === 'text') {
        const color = hex(colors[item.color]), box = item.effect === 'box';
        page.addText(item.text, { ...place, fontFace: item.font, fontSize: item.size, bold: item.bold, italic: item.italic,
          align: item.align, valign: box ? 'middle' : 'top', margin: 0, color: box ? hex(onBox(colors, item)) : color,
          ...(box && { fill: { color } }), ...(item.effect === 'glow' && { glow: { size: 12, opacity: .5, color } }),
          ...(item.effect === 'outline' && { color: hex(colors.bg), outline: { size: 1.5, color } }) });
      } else if (item.type === 'art' || (['people', 'number', 'road', 'depth'].includes(item.kind) && chartData(project, item))) {
        page.addShape('rect', { ...place, objectName: 'drawn-' + drawn.length });
        drawn.push(drawnXml('p', project, item, item, ++shapes * 1000, altText));
        // A person's own pictures on a road stand on top as ordinary pictures.
        for (const p of item.kind === 'road' ? drawing(project, item).pictures : []) {
          const media = project.media[p.media];
          page.addImage({ x: item.x + p.x, y: item.y + p.y, w: p.w, h: p.h, data: media.type + ';base64,' + media.data, altText: chartData(project, item).labels[p.row] });
          if (item.step && item.build !== 'light') steps.push([item.step, made]);
          made++;
        }
      } else if (item.type === 'chart') {
        const data = chartData(project, item);
        const values = labelled(data);
        if (data.bridge) {
          const labels = data.labels.map((label, i) => label + '\n' + data.bridge.marks[i]);
          charts.push(stacks(data).map(s => ({ name: s.name, labels, values: s.values })));
          page.addChart(ppt.ChartType.bar, structuredClone(charts.at(-1)), { ...place, altText,
            barDir: 'col', barGrouping: 'stacked', barGapWidthPct: 40, chartColors: stackColors(colors).map(color => color ? hex(color) : 'transparent'),
            showTitle: true, title: data.title, titleColor: ink, titleFontSize: 18, titleFontFace: 'Arial', showLegend: false,
            catAxisLabelColor: ink, catAxisLabelFontSize: 12, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
            ...(data.bridge.floor && { valAxisMinVal: data.bridge.floor }) });
          continue;
        }
        charts.push(data.series.map(s => ({ name: s.name, labels: data.labels, values: s.values })));
        page.addChart(item.kind === 'line' ? ppt.ChartType.line : ppt.ChartType.bar, structuredClone(charts.at(-1)), { ...place, altText,
            barDir: item.kind === 'bar' ? 'bar' : 'col', barGapWidthPct: 60, chartColors: (data.mark < 0 ? chartColors(colors, data).slice(0, data.series.length) : data.labels.map((_, i) => i === data.mark ? colors.accent : colors.mute)).map(hex),
            showTitle: true, title: data.title, titleColor: ink, titleFontSize: 18, titleFontFace: 'Arial',
            showLegend: data.series.length > 1, legendPos: 'b', legendColor: ink, legendFontSize: 14,
            catAxisLabelColor: ink, catAxisLabelFontSize: 14, catAxisLabelPos: 'low', ...(item.kind === 'bar' && { catAxisOrientation: 'maxMin' }),
            valAxisHidden: values, valAxisLabelColor: ink, valAxisLabelFontSize: 12,
            valGridLine: values ? { style: 'none' } : { color: '808080', size: .5 }, catGridLine: { style: 'none' },
            showValue: values, dataLabelColor: ink, dataLabelFontSize: 14, dataLabelFormatCode: '#,##0.##;-#,##0.##',
            dataLabelPosition: item.kind === 'line' ? 't' : 'outEnd', lineSize: 2, lineDataSymbolSize: 8, displayBlanksAs: 'gap' });
      } else if (item.type === 'table') {
        const table = slideTable(project, item);
        const cell = (text, i, bold) => ({ text, options: { bold, align: table.right[i] ? 'right' : 'left',
          border: [{ type: 'none' }, { type: 'none' }, { type: 'solid', pt: .75, color: '808080' }, { type: 'none' }] } });
        page.addTable([table.columns.map((c, i) => cell(c, i, true)), ...table.rows.map(row => row.map((c, i) => cell(c, i, false)))],
          { ...place, fontFace: 'Arial', fontSize: 14, color: ink, rowH: Math.min(.4, item.h / (table.rows.length + 1)), margin: [.04, .08, .04, .08] });
      } else {
        const media = project.media[item.media], data = media.type + ';base64,' + media.data;
        if (item.type === 'image') page.addImage({ ...place, data, altText });
        else page.addMedia({ ...place, type: 'video', extn: 'mp4', data, objectName: altText,
          ...(media.poster && { cover: 'data:image/png;base64,' + media.poster }) });
      }
    }
    waits[waits.length - 1] = steps.sort((a, b) => a[0] - b[0]).map(([, at]) => at);
    if (slide.notes) page.addNotes(slide.notes);
  }
  return writeDeck(ppt, charts, outputType, drawn, waits, project.motion !== 'still');
}

const xml = value => plain(String(value)).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// Cells and column names read _x0041_ as a code for a letter, so that text needs a mark. Drawings and charts do not.
const cellXml = value => xml(value).replace(/_x[0-9A-Fa-f]{4}_/g, '_x005F$&');
// A drawing as a group of ordinary Office shapes. PowerPoint and Excel use the same shapes under different names. The name tells this app what it was when the file is opened again.
function drawnXml(kind, project, item, at, first, alt) {
  const { paths, texts } = drawing(project, item), e = n => Math.round(n * EMU), solid = color => `<a:solidFill><a:srgbClr val="${hex(color)}"/></a:solidFill>`, ink = palette(project.theme).ink;
  const own = kind === 'p' ? '<p:nvPr/>' : '', name = 'Open Knots ' + (item.type === 'art' ? [item.kind, item.color, item.ground].join(' ') : item.kind === 'road' ? ['road', project.media?.[item.media] ? 'own' : item.thing ?? 'walker', item.road ?? 'lanes'].join(' ') : item.kind);
  const quiet = item.type === 'art' ? `<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>` : '';
  const shape = (x, y, w, h, body, words = '') => `<${kind}:sp${own ? '' : ' macro="" textlink=""'}><${kind}:nvSpPr><${kind}:cNvPr id="${++first}" name="Part ${first % 1000}"/><${kind}:cNvSpPr${words ? ' txBox="1"' : ''}/>${own}</${kind}:nvSpPr><${kind}:spPr><a:xfrm><a:off x="${e(x)}" y="${e(y)}"/><a:ext cx="${e(w)}" cy="${e(h)}"/></a:xfrm>${body}</${kind}:spPr>${words}</${kind}:sp>`;
  const points = n => n.map((v, i) => i % 2 ? '' : `<a:pt x="${e(v)}" y="${e(n[i + 1])}"/>`).join(''), step = { M: n => `<a:moveTo>${points(n)}</a:moveTo>`, L: n => `<a:lnTo>${points(n)}</a:lnTo>`, C: n => `<a:cubicBezTo>${points(n)}</a:cubicBezTo>`, Z: () => '<a:close/>' };
  return `<${kind}:grpSp><${kind}:nvGrpSpPr><${kind}:cNvPr id="${first}" name="${name}" descr="${xml(quiet ? '' : alt)}">${quiet}</${kind}:cNvPr><${kind}:cNvGrpSpPr/>${own}</${kind}:nvGrpSpPr>` +
    `<${kind}:grpSpPr><a:xfrm><a:off x="${e(at.x)}" y="${e(at.y)}"/><a:ext cx="${e(item.w)}" cy="${e(item.h)}"/><a:chOff x="0" y="0"/><a:chExt cx="${e(item.w)}" cy="${e(item.h)}"/></a:xfrm></${kind}:grpSpPr>` +
    paths.map(p => shape(0, 0, item.w, item.h, `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${e(item.w)}" h="${e(item.h)}"${p.line ? ' fill="none"' : ''}>${p.d.map(([c, ...n]) => step[c](n)).join('')}</a:path></a:pathLst></a:custGeom>` +
      (p.line ? `<a:noFill/><a:ln w="${e(p.line)}" cap="flat">${solid(p.color)}<a:round/></a:ln>` : solid(p.color) + '<a:ln><a:noFill/></a:ln>'))).join('') +
    texts.map(t => shape(t.x, t.y, t.w, t.size / 60, '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>', `<${kind}:txBody><a:bodyPr wrap="${t.align === 'left' ? 'none' : 'square'}" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"/><a:lstStyle/><a:p><a:pPr algn="${t.align === 'center' ? 'ctr' : t.align === 'right' ? 'r' : 'l'}"/><a:r><a:rPr lang="en-US" sz="${Math.round(t.size * 100)}" b="${+t.bold}">${solid(t.color ?? ink)}<a:latin typeface="Arial"/></a:rPr><a:t>${xml(t.text)}</a:t></a:r></a:p></${kind}:txBody>`)).join('') + `</${kind}:grpSp>`;
}
const letters = i => (i > 25 ? letters(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
const EMU = 914400, COLUMN = 609600, ROW = 190500;
const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const draw = 'http://schemas.openxmlformats.org/drawingml/2006/';
const packageTypes = 'application/vnd.openxmlformats-officedocument.';
const relations = list => head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  list.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${office}/${type}" Target="${target}"/>`).join('') + '</Relationships>';
const day = 86400000, epoch = Date.UTC(1899, 11, 30);
const serial = value => (Date.parse(value) - epoch) / day;
const isDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && value >= '1900-03-01' &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

function chartXml(item, data, sheet, colors) {
  const ref = (at, first, end) => `'${sheet.replaceAll("'", "''")}'!$${letters(at)}$${first}${end ? `:$${letters(at)}$${end}` : ''}`;
  const count = data.labels.length, line = item.kind === 'line', stack = Boolean(data.bridge), values = !stack && labelled(data);
  const dated = data.labels.every(isDate);
  const fill = color => `<a:solidFill><a:srgbClr val="${hex(color)}"/></a:solidFill>`;
  const font = (size, bold = 0) => `<a:defRPr sz="${size}00" b="${bold}">${fill(colors.ink)}<a:latin typeface="Arial"/></a:defRPr>`;
  const style = size => `<c:txPr><a:bodyPr/><a:p><a:pPr>${font(size)}</a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>`;
  const points = list => `<c:ptCount val="${count}"/>` + list.map((v, i) => v === null ? '' : `<c:pt idx="${i}"><c:v>${xml(v)}</c:v></c:pt>`).join('');
  const flags = shown => `<c:showLegendKey val="0"/><c:showVal val="${shown}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/>`;
  const series = data.series.map((s, i) => {
    const color = !stack ? fill(data.mark < 0 ? chartColors(colors, data)[i] : colors.mute) : i ? fill(stackColors(colors)[i]) : '<a:noFill/>';
    return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:strRef><c:f>${xml(ref(s.at, 1))}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xml(s.name)}</c:v></c:pt></c:strCache></c:strRef></c:tx>` +
      (line ? `<c:spPr><a:ln w="25400">${color}</a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="8"/><c:spPr>${color}</c:spPr></c:marker>`
        : `<c:spPr>${color}</c:spPr><c:invertIfNegative val="0"/>`) +
      (data.mark < 0 ? '' : `<c:dPt><c:idx val="${data.mark}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr>${fill(colors.accent)}</c:spPr></c:dPt>`) +
      `<c:dLbls>${values ? `<c:numFmt formatCode="#,##0.##" sourceLinked="0"/><c:spPr><a:noFill/></c:spPr>${style(14)}<c:dLblPos val="${line ? 't' : 'outEnd'}"/>` : ''}${flags(+values)}</c:dLbls>` +
      `<c:cat>${dated ? '<c:numRef>' : '<c:strRef>'}<c:f>${xml(ref(data.labelAt, 2, count + 1))}</c:f>${dated ? `<c:numCache><c:formatCode>yyyy\\-mm\\-dd</c:formatCode>${points(data.labels.map(serial))}</c:numCache></c:numRef>` : `<c:strCache>${points(data.labels)}</c:strCache></c:strRef>`}</c:cat>` +
      `<c:val><c:numRef><c:f>${xml(ref(s.at, 2, count + 1))}</c:f><c:numCache><c:formatCode>General</c:formatCode>${points(s.values)}</c:numCache></c:numRef></c:val>${line ? '<c:smooth val="0"/>' : ''}</c:ser>`;
  }).join('');
  const bar = item.kind === 'bar';
  const axis = (id, cross, position, extra, hidden, rest, tail) => `<c:${id === 1 ? 'catAx' : 'valAx'}><c:axId val="${id}"/><c:scaling><c:orientation val="${bar && id === 1 ? 'maxMin' : 'minMax'}"/>${id === 2 && data.bridge?.floor ? `<c:min val="${data.bridge.floor}"/>` : ''}</c:scaling>` +
    `<c:delete val="${+hidden}"/><c:axPos val="${position}"/>${extra}<c:numFmt formatCode="${dated && id === 1 ? 'yyyy\\-mm\\-dd' : 'General'}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/>${rest}${style(id === 1 && !stack ? 14 : 12)}<c:crossAx val="${cross}"/><c:crosses val="autoZero"/>${tail}</c:${id === 1 ? 'catAx' : 'valAx'}>`;
  const grey = '<a:ln w="6350"><a:solidFill><a:srgbClr val="808080"/></a:solidFill></a:ln>';
  return head + `<c:chartSpace xmlns:c="${draw}chart" xmlns:a="${draw}main" xmlns:r="${office}"><c:roundedCorners val="0"/><c:chart>` +
    `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr>${font(18, 1)}</a:pPr><a:r><a:rPr lang="en-US" sz="1800" b="1">${fill(colors.ink)}<a:latin typeface="Arial"/></a:rPr><a:t>${xml(data.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>` +
    `<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>` +
    (line ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series}<c:marker val="1"/>`
      : `<c:barChart><c:barDir val="${bar ? 'bar' : 'col'}"/><c:grouping val="${stack ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${series}<c:gapWidth val="${stack ? 40 : 60}"/>${stack ? '<c:overlap val="100"/>' : ''}`) +
    `<c:axId val="1"/><c:axId val="2"/></c:${line ? 'lineChart' : 'barChart'}>` +
    axis(1, 2, bar ? 'l' : 'b', '', false, `<c:spPr>${grey}</c:spPr>`, '<c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/>') +
    axis(2, 1, bar ? 'b' : 'l', values || stack ? '' : `<c:majorGridlines><c:spPr>${grey}</c:spPr></c:majorGridlines>`, values || stack, '', '<c:crossBetween val="between"/>') +
    `</c:plotArea>${data.series.length > 1 && !stack ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${style(14)}</c:legend>` : ''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>` +
    '<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:chartSpace>';
}

const sheetTitle = name => name.replace(/[[\]:*?/\\]/g, ' ').replace(/^[\s']+|[\s']+$/g, '').replace(/^history$/i, 'History data');
// The sheet each table gets, in order. Reading a workbook back must look for exactly these names.
export function sheetNames(tables) {
  const names = [];
  tables.forEach((table, i) => names.push(uniqueName(sheetTitle(table.name), names, 'Table ' + (i + 1), 31)));
  return names;
}
// One sheet per table, as a named Excel Table that Power BI can load, then one sheet per slide
// with its words, pictures and live charts. Video cannot live in a workbook, so its first picture stands in.
export async function makeWorkbook(project, outputType = 'blob') {
  const zip = new JSZip(), colors = palette(project.theme);
  const types = [], sheets = [], shared = new Map();
  const add = (path, body, type) => { zip.file(path, body); if (type) types.push(`<Override PartName="/${path}" ContentType="${packageTypes}${type}+xml"/>`); };
  const string = value => { if (!shared.has(value)) shared.set(value, shared.size); return shared.get(value); };
  const sheetName = (wanted, fallback) => uniqueName(sheetTitle(wanted),
    sheets.map(s => s.name), fallback, 31);
  const addSheet = (name, body, rels) => {
    sheets.push({ name });
    add(`xl/worksheets/sheet${sheets.length}.xml`, head + `<worksheet xmlns="${main}" xmlns:r="${office}">${body}</worksheet>`, 'spreadsheetml.worksheet');
    if (rels) zip.file(`xl/worksheets/_rels/sheet${sheets.length}.xml.rels`, relations(rels));
  };
  // A list to choose from saves typing. Another word can still be written.
  const choices = table => { const lists = Object.entries(table.lists ?? {}).filter(([name]) => table.columns.includes(name)); return lists.length ? `<dataValidations count="${lists.length}">${lists.map(([name, words]) => { const c = letters(table.columns.indexOf(name)); return `<dataValidation type="list" allowBlank="1" sqref="${c}2:${c}5000"><formula1>"${words.join()}"</formula1></dataValidation>`; }).join('')}</dataValidations>` : ''; };
  const named = sheetNames(project.tables), names = new Map(project.tables.map((table, t) => [table.name, named[t]]));
  project.tables.forEach((table, t) => {
    const cell = (value, c, r, style = '') => {
      const at = ` r="${letters(c)}${r}"`;
      if (value === null) return '';
      if (typeof value === 'number') return `<c${at}><v>${value}</v></c>`;
      if (isDate(value) && !style) return `<c${at} s="2"><v>${serial(value)}</v></c>`;
      return `<c${at}${style} t="s"><v>${string(value)}</v></c>`;
    };
    const range = 'A1:' + letters(table.columns.length - 1) + (table.rows.length + 1);
    const widths = table.columns.map((name, i) => Math.min(48, Math.max(10, ...[name, ...table.rows.slice(0, 200).map(row => row[i])].map(v => String(v ?? '').length + 3))));
    const linked = table.rows.length > 0;
    addSheet(names.get(table.name), `<dimension ref="${range}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>` +
      [table.columns, ...table.rows].map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, c, r + 1, r ? '' : ' s="1"')).join('')}</row>`).join('') +
      `</sheetData>${choices(table)}<headerFooter><oddFooter>&amp;L${MADE}&amp;R&amp;P / &amp;N</oddFooter></headerFooter>${linked ? '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>' : ''}`, linked && [['table', `../tables/table${t + 1}.xml`]]);
    if (linked) add(`xl/tables/table${t + 1}.xml`, head + `<table xmlns="${main}" id="${t + 1}" name="Table_${t + 1}" displayName="Table_${t + 1}" ref="${range}" totalsRowShown="0"><autoFilter ref="${range}"/>` +
      `<tableColumns count="${table.columns.length}">${table.columns.map((c, i) => `<tableColumn id="${i + 1}" name="${cellXml(c)}"/>`).join('')}</tableColumns><tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`, 'spreadsheetml.table');
  });
  // The stacked columns are formulas on their own sheet, so the chart follows edits to the table.
  const stepSheet = (data, from) => {
    const series = stacks(data), labels = data.labels.map((label, i) => label + '\n' + data.bridge.marks[i]), last = labels.length + 1;
    const cell = (at, row) => `'${from.replaceAll("'", "''")}'!${letters(at)}${row}`;
    const whole = data.series[0].values.every(Number.isInteger) ? '#,##0' : '#,##0.00';
    const rows = labels.map((label, i) => {
      const r = i + 2, value = cell(data.series[0].at, r), total = r === 2 || r === last;
      const formulas = [total ? '0' : `MIN(F${r - 1},F${r})`, total ? value : '0', total ? '0' : `MAX(0,${value})`, total ? '0' : `MAX(0,-${value})`, total ? value : `F${r - 1}+${value}`];
      const values = [...series.map(s => s.values[i]), data.bridge.bars[i].to];
      const line = isDate(data.labels[i]) ? `TEXT(${cell(data.labelAt, r)},"yyyy-mm-dd")` : cell(data.labelAt, r);
      return `<row r="${r}"><c r="A${r}" t="str"><f>${xml(`${line}&CHAR(10)&TEXT(${value},"${total ? whole : `+${whole};-${whole};0`}")`)}</f><v>${xml(label)}</v></c>` +
        formulas.map((f, k) => `<c r="${letters(k + 1)}${r}"><f>${xml(f)}</f><v>${values[k]}</v></c>`).join('') + '</row>';
    }).join('');
    const name = sheetName('Steps ' + (charts + 1), 'Steps');
    addSheet(name, `<cols><col min="1" max="1" width="30" customWidth="1"/><col min="2" max="6" width="14" customWidth="1"/></cols><sheetData><row r="1">${['Line', ...series.map(s => s.name), 'Running total'].map((v, c) => `<c r="${letters(c)}1" s="1" t="s"><v>${string(v)}</v></c>`).join('')}</row>${rows}</sheetData>`);
    return [{ ...data, labels, labelAt: 0, series }, name];
  };
  let charts = 0;
  const pictures = new Map();
  const picture = (key, extension, data) => {
    if (!pictures.has(key)) { pictures.set(key, `image${pictures.size + 1}.${extension}`); zip.file('xl/media/' + pictures.get(key), data, { base64: true }); }
    return '../media/' + pictures.get(key);
  };
  project.slides.forEach((slide, n) => {
    const rels = [], shapes = [];
    // A sheet has nothing left of column A or above row 1, so a slide with things over its edge moves as a whole.
    const over = side => .2 - Math.min(0, ...slide.items.map(item => item[side])), dx = over('x'), dy = over('y');
    const anchor = (item, body) => {
      const x = Math.round((item.x + dx) * EMU), y = Math.round((item.y + dy) * EMU);
      shapes.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>${Math.floor(x / COLUMN)}</xdr:col><xdr:colOff>${x % COLUMN}</xdr:colOff><xdr:row>${Math.floor(y / ROW)}</xdr:row><xdr:rowOff>${y % ROW}</xdr:rowOff></xdr:from>` +
        `<xdr:ext cx="${Math.round(item.w * EMU)}" cy="${Math.round(item.h * EMU)}"/>${body}<xdr:clientData/></xdr:oneCellAnchor>`);
    };
    const names2 = item => `id="${shapes.length + 2}" name="${xml(item.type)} ${shapes.length + 1}" descr="${xml(describe(project, item).slice(0, 1000))}"`;
    const frame = item => `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(item.w * EMU)}" cy="${Math.round(item.h * EMU)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
    const solid = color => `<a:solidFill><a:srgbClr val="${hex(color)}"/></a:solidFill>`;
    const words = (item, value) => {
      const color = colors[item.color], box = item.effect === 'box', outline = item.effect === 'outline';
      const run = `<a:rPr lang="en-US" sz="${Math.round(item.size * 100)}" b="${+item.bold}" i="${+item.italic}">${outline ? `<a:ln w="19050">${solid(color)}</a:ln>` : ''}${outline ? '<a:noFill/>' : solid(box ? onBox(colors, item) : color)}` +
        `${item.effect === 'glow' ? `<a:effectLst><a:glow rad="152400"><a:srgbClr val="${hex(color)}"><a:alpha val="50000"/></a:srgbClr></a:glow></a:effectLst>` : ''}<a:latin typeface="${item.font}"/></a:rPr>`;
      anchor(item, `<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr ${names2(item)}/><xdr:cNvSpPr txBox="1"/></xdr:nvSpPr><xdr:spPr>${frame(item)}${box ? solid(color) : '<a:noFill/>'}</xdr:spPr>` +
        `<xdr:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${box ? 'ctr' : 't'}"/><a:lstStyle/>` +
        value.split('\n').map(line => `<a:p><a:pPr algn="${{ left: 'l', center: 'ctr', right: 'r' }[item.align]}"/>${line ? `<a:r>${run}<a:t>${xml(line)}</a:t></a:r>` : ''}</a:p>`).join('') + '</xdr:txBody></xdr:sp>');
    };
    const note = (item, value) => words({ ...item, size: 16, color: 'ink', effect: 'none', align: 'left', bold: false, italic: false, font: 'Arial' }, value);
    const back = { type: 'background', x: 0, y: 0, w: WIDTH, h: HEIGHT, alt: 'Slide background' };
    anchor(back, `<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr ${names2(back)}/><xdr:cNvSpPr/></xdr:nvSpPr><xdr:spPr>${frame(back)}${solid(colors.bg)}<a:ln><a:noFill/></a:ln></xdr:spPr></xdr:sp>`);
    const photo = (item, id) => {
      const media = project.media[id], video = item.type === 'video';
      rels.push(['image', picture(id, video ? 'png' : media.type.slice(6), video ? media.poster : media.data)]);
      anchor(item, `<xdr:pic><xdr:nvPicPr><xdr:cNvPr ${names2(item)}/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${rels.length}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr>${frame(item)}</xdr:spPr></xdr:pic>`);
    };
    for (const item of slide.items) {
      const media = project.media[item.media];
      if (item.type === 'text') words(item, item.text);
      else if (item.type === 'art' || (['people', 'number', 'road', 'depth'].includes(item.kind) && chartData(project, item))) {
        anchor(item, drawnXml('xdr', project, item, { x: 0, y: 0 }, (shapes.length + 1) * 1000, describe(project, item).slice(0, 1000)));
        for (const p of item.kind === 'road' ? drawing(project, item).pictures : []) photo({ type: 'image', alt: chartData(project, item).labels[p.row], x: item.x + p.x, y: item.y + p.y, w: p.w, h: p.h }, p.media);
      }
      else if (item.type === 'chart') {
        const data = chartData(project, item);
        if (!data) continue;
        const [drawn, source] = data.bridge ? stepSheet(data, names.get(item.table)) : [data, names.get(item.table)];
        add(`xl/charts/chart${++charts}.xml`, chartXml(item, drawn, source, colors), 'drawingml.chart');
        rels.push(['chart', `../charts/chart${charts}.xml`]);
        anchor(item, `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr ${names2(item)}/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>` +
          `<a:graphic><a:graphicData uri="${draw}chart"><c:chart xmlns:c="${draw}chart" r:id="rId${rels.length}"/></a:graphicData></a:graphic></xdr:graphicFrame>`);
      } else if (item.type === 'table') note(item, 'Table: see the sheet “' + (names.get(item.table) ?? item.table) + '”');
      else if (item.type === 'video' && !media.poster) note(item, 'Video: ' + media.name + ' (plays in the PowerPoint file)');
      else {
        photo(item, item.media);
      }
    }
    addSheet(sheetName('Slide ' + (n + 1), 'Slide'), `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15" customHeight="1"/><cols><col min="1" max="60" width="8" customWidth="1"/></cols><sheetData/><pageSetup orientation="landscape"/><drawing r:id="rId1"/>`, [['drawing', `../drawings/drawing${n + 1}.xml`]]);
    add(`xl/drawings/drawing${n + 1}.xml`, head + `<xdr:wsDr xmlns:xdr="${draw}spreadsheetDrawing" xmlns:a="${draw}main" xmlns:r="${office}">${shapes.join('')}</xdr:wsDr>`, 'drawing');
    if (rels.length) zip.file(`xl/drawings/_rels/drawing${n + 1}.xml.rels`, relations(rels));
  });
  // The last sheet carries the mark and says what the file is. Its first words tell Open Knots not to read it as figures.
  const about = [[MADE], ...(project.about ?? [['Each sheet with a table can be opened again in Open Knots.'], ['Open Knots works on your own device and sends nothing away.']])];
  addSheet(sheetName('About', 'About'), `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><cols><col min="1" max="1" width="5" customWidth="1"/><col min="2" max="2" width="34" customWidth="1"/><col min="3" max="3" width="92" customWidth="1"/><col min="4" max="4" width="24" customWidth="1"/></cols><sheetData>` +
    about.map((line, r) => line.length ? `<row r="${r + 1}"${r ? '' : ' ht="26" customHeight="1"'}>${line.map((v, c) => `<c r="${letters(c + 1)}${r + 1}" s="${r ? ['Column', 'Figure', 'Program'].includes(line[0]) ? 1 : 0 : 3}" t="s"><v>${string(v)}</v></c>`).join('')}</row>` : '').join('') + '</sheetData><pageSetup orientation="landscape" fitToHeight="0"/><drawing r:id="rId1"/>', [['drawing', '../drawings/drawingAbout.xml']]);
  zip.file('xl/media/open-knots.png', MARK, { base64: true });
  add('xl/drawings/drawingAbout.xml', head + `<xdr:wsDr xmlns:xdr="${draw}spreadsheetDrawing" xmlns:a="${draw}main" xmlns:r="${office}"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>50000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>30000</xdr:rowOff></xdr:from><xdr:ext cx="270000" cy="270000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Open Knots" descr="Open Knots"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="270000" cy="270000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`, 'drawing');
  zip.file('xl/drawings/_rels/drawingAbout.xml.rels', relations([['image', '../media/open-knots.png']]));
  add('xl/sharedStrings.xml', head + `<sst xmlns="${main}" uniqueCount="${shared.size}">${[...shared.keys()].map(s => `<si><t xml:space="preserve">${cellXml(s)}</t></si>`).join('')}</sst>`, 'spreadsheetml.sharedStrings');
  add('xl/styles.xml', head + `<styleSheet xmlns="${main}"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="15"/><color rgb="FF2B45E0"/><name val="Arial"/></font></fonts>` +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B45E0"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>', 'spreadsheetml.styles');
  add('xl/workbook.xml', head + `<workbook xmlns="${main}" xmlns:r="${office}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`, 'spreadsheetml.sheet.main');
  zip.file('xl/_rels/workbook.xml.rels', relations([...sheets.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml'], ['sharedStrings', 'sharedStrings.xml']]));
  zip.file('_rels/.rels', relations([['officeDocument', 'xl/workbook.xml']]));
  zip.file('[Content_Types].xml', head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    ['png', 'jpeg', 'gif'].map(e => `<Default Extension="${e}" ContentType="image/${e}"/>`).join('') + types.join('') + '</Types>');
  return zip.generateAsync({ type: outputType, compression: 'DEFLATE', mimeType: packageTypes + 'spreadsheetml.sheet' });
}

// Whether a number format shows a date or a time. Elapsed hours such as [h]:mm count as a time.
function clockwork(code) {
  const bare = code.replace(/"[^"]*"|\[(?!(?:h+|m+|s+)\])[^\]]*\]|\\./gi, '');
  return /[yd]/i.test(bare) ? 'date' : /[hs]/i.test(bare) ? 'time' : /m/i.test(bare) && !/[0#]/.test(bare) ? 'date' : '';
}
function toTime(days) {
  const seconds = Math.round(days * 86400), two = n => String(n).padStart(2, '0');
  return Math.floor(seconds / 3600) + ':' + two(Math.floor(seconds / 60) % 60) + (seconds % 60 ? ':' + two(seconds % 60) : '');
}
const toDate = days => new Date(epoch + Math.floor(days) * day).toISOString().slice(0, 10);
const all = (node, name) => node ? [...node.getElementsByTagNameNS('*', name)] : [];
async function openPackage(bytes, limit, wrong) {
  let zip;
  try { zip = await JSZip.loadAsync(bytes); } catch { throw new Error(wrong); }
  const broken = 'Part of this file is damaged. Open it in Office, save a new copy and try that one.';
  let used = 0;
  // Counts what really comes out, because a small harmful file can unpack to more than the memory holds.
  const unpack = file => new Promise((done, fail) => {
    const parts = [], stream = file.internalStream('uint8array');
    stream.on('data', part => {
      if ((used += part.length) > limit) { stream.pause(); fail(new Error('This file is too large to open.')); } else parts.push(part);
    }).on('error', () => fail(new Error(broken))).on('end', () => done(new Blob(parts))).resume();
  });
  return { zip, unpack, read: async path => {
    const file = zip.file(path.replace(/^\//, ''));
    const page = file && new DOMParser().parseFromString(await (await unpack(file)).text(), 'application/xml');
    if (page?.getElementsByTagName('parsererror').length) throw new Error(broken);
    return page;
  } };
}

// Reads the values in an .xlsx file, including the last saved result of each formula.
// "plain" gives a percentage as Excel stores it, 0.25, for a file this app wrote itself.
export async function readWorkbook(bytes, plain) {
  const { read } = await openPackage(bytes, 150e6, 'Open an .xlsx file. Save older .xls or .ods files as .xlsx first.');
  // Phonetic guides (rPh) sit beside the real text and are left out.
  const words = node => all(node, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('').replace(/_x([0-9A-Fa-f]{4})_/g, (_, code) => String.fromCharCode(parseInt(code, 16)));
  const book = await read('xl/workbook.xml');
  if (!book) throw new Error('This file is not an Excel workbook.');
  const targets = new Map(all(await read('xl/_rels/workbook.xml.rels'), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const strings = all(await read('xl/sharedStrings.xml'), 'si').map(words);
  const styles = await read('xl/styles.xml');
  const custom = new Map(all(styles, 'numFmt').map(f => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')]));
  const dates = all(all(styles, 'cellXfs')[0], 'xf').map(xf => {
    const id = xf.getAttribute('numFmtId');
    if (id === '9' || id === '10' || /%/.test((custom.get(id) ?? '').replace(/"[^"]*"|\\./g, ''))) return 'percent';
    return (id >= 14 && id <= 17) || id === '22' ? 'date' : (id >= 18 && id <= 21) || (id >= 45 && id <= 47) ? 'time' : clockwork(custom.get(id) ?? '');
  });
  const shift = ['1', 'true'].includes(all(book, 'workbookPr')[0]?.getAttribute('date1904')) ? 1462 : 0;
  const tables = [], hidden = [];
  let empty = 0;
  for (const sheet of all(book, 'sheet')) {
    // Someone hid this sheet, so its figures must not appear in a presentation unasked.
    if (/hidden/i.test(sheet.getAttribute('state') ?? '')) { hidden.push(sheet.getAttribute('name')); continue; }
    const target = targets.get(sheet.getAttributeNS(office, 'id')) ?? '';
    const page = await read(target.startsWith('/') ? target : 'xl/' + target);
    const grid = all(page, 'row').map(row => {
      const line = [];
      let at = -1;
      for (const c of all(row, 'c')) {
        const name = c.getAttribute('r')?.replace(/\d+/g, '');
        at = name ? [...name].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : at + 1;
        const type = c.getAttribute('t'), raw = all(c, 'v')[0]?.textContent;
        if ((raw === undefined || (raw === '' && type !== 'str')) && all(c, 'f').length) empty++;
        let value = type === 'inlineStr' ? words(c) : raw === undefined ? null : type === 's' ? strings[raw] : type === 'b' ? (raw === '1' ? 'Yes' : 'No') : raw;
        if ((!type || type === 'n') && value) {
          value = Number(value);
          const shown = dates[c.getAttribute('s')];
          if (shown === 'date' && value + shift >= 61) value = toDate(value + shift);
          else if (shown === 'time' && value >= 0) value = toTime(value);
          else if (shown === 'percent' && !plain) value = Number((value * 100).toPrecision(12)) + '%';
        }
        if (value === null || value === '') continue;
        if (at >= MAX_COLUMNS) throw new Error('A table can have up to ' + MAX_COLUMNS + ' columns.');
        line[at] = value;
      }
      return Array.from(line);
    }).filter(line => line.length);
    if (grid.length > MAX_ROWS + 1) throw new Error('A table can have up to ' + MAX_ROWS + ' rows.');
    // The helper sheets behind our own Start to end charts are not data.
    if (grid[0]?.filter(Boolean).join() === MADE) continue;
    if (grid[0]?.join() === 'Line,Base,Total,Added,Removed,Running total') continue;
    const from = plain ? 0 : headingRow(grid);
    if (grid.length > from + 1) tables.push(makeTable(sheet.getAttribute('name'), grid.slice(from)));
  }
  if (!tables.length) throw new Error('No ' + (hidden.length ? 'visible ' : '') + 'sheet in this workbook has a header row with data under it.');
  tables.notes = [hidden.length && 'Hidden sheets were not opened: ' + hidden.join(', ') + '.',
    empty && empty + (empty === 1 ? ' formula has' : ' formulas have') + ' no saved result and came in blank. Open the file in Excel, save it and try again.'].filter(Boolean).join(' ');
  return tables;
}

// Reads an ordinary .pptx: words, pictures, MP4 videos, tables, charts and notes, each where it sat on the slide.
// Anything the Builder cannot hold is counted in "left", so the person is told instead of finding out later.
export async function readPowerPoint(bytes, name, readMedia) {
  const { zip, unpack, read } = await openPackage(bytes, 400e6, 'Open a .pptx file. Save older .ppt or .odp files as .pptx first.');
  const deck = await read('ppt/presentation.xml');
  if (!deck) throw new Error('This file is not a PowerPoint presentation.');
  const child = (node, ...names) => names.reduce((at, wanted) => at && [...at.children].find(x => x.localName === wanted), node) ?? null;
  const links = async path => {
    const at = path.lastIndexOf('/') + 1, list = all(await read(path.slice(0, at) + '_rels/' + path.slice(at) + '.rels'), 'Relationship');
    // A web address is never followed, and an odd one must not stop the rest of the file from opening.
    return new Map(list.map(x => {
      const outside = x.getAttribute('TargetMode') === 'External', kind = (x.getAttribute('Type') ?? '').split('/').pop();
      let target = '';
      try { if (!outside) target = decodeURIComponent(new URL(x.getAttribute('Target'), 'http://x/' + path).pathname.slice(1)); } catch { /* Counted as left out where it is used. */ }
      return [x.getAttribute('Id'), { kind, outside, path: target }];
    }));
  };
  // A soft line break stays a line break, so "12" over "34" cannot become 1234.
  const said = p => [...p.children].map(x => x.localName === 'br' ? '\n' : ['r', 'fld'].includes(x.localName) ? child(x, 't')?.textContent ?? '' : '').join('').replaceAll('\v', '\n');
  const linked = (map, kind) => [...map.values()].find(x => x.kind === kind)?.path;
  const related = node => node?.getAttributeNS(office, 'embed') || node?.getAttributeNS(office, 'link') || node?.getAttributeNS(office, 'id');
  const size = all(deck, 'sldSz')[0], full = [size.getAttribute('cx') / EMU, size.getAttribute('cy') / EMU];
  const scale = Math.min(WIDTH / full[0], HEIGHT / full[1]), shift = [(WIDTH - full[0] * scale) / 2, (HEIGHT - full[1] * scale) / 2];
  const tables = [], media = {}, slides = [], left = {}, seen = new Map();
  let redrawn = 0;
  const skip = what => { left[what] = (left[what] ?? 0) + 1; };
  const addTable = (wanted, grid) => {
    const made = makeTable('', grid), known = tables.find(t => JSON.stringify([t.columns, t.rows]) === JSON.stringify([made.columns, made.rows]));
    if (known) return known; // Charts of the same figures share one table.
    if (tables.length === 50) return null;
    const table = { ...made, name: uniqueName(wanted, tables.map(t => t.name), 'Table', 31) };
    tables.push(table);
    return table;
  };
  const loaded = new Map(), layer = async path => {
    if (!loaded.has(path)) loaded.set(path, { page: await read(path), rels: await links(path) });
    return loaded.get(path);
  };
  const paths = await links('ppt/presentation.xml'), order = all(deck, 'sldId').map(x => paths.get(related(x))?.path).filter(Boolean);
  if (!order.length) throw new Error('This presentation has no slides.');
  if (order.length > 200) throw new Error('A presentation can have up to 200 slides.');
  let theme;
  const hidden = [];
  for (const path of order) if (['0', 'false'].includes((await layer(path)).page?.documentElement.getAttribute('show'))) hidden.push(path);
  for (const [n, path] of order.entries()) {
    // PowerPoint skips hidden slides when presenting, and the Builder has no hidden slides.
    if (hidden.includes(path) && hidden.length < order.length) { skip('hidden slide'); continue; }
    const { page, rels } = await layer(path), layout = await layer(linked(rels, 'slideLayout') ?? ''), master = await layer(linked(layout.rels, 'slideMaster') ?? '');
    if (!theme) {
      const styles = await read(linked(master.rels, 'theme') ?? ''), map = all(master.page, 'clrMap')[0];
      const paint = [page, layout.page, master.page].map(x => all(x, 'bg')[0]).find(Boolean), exact = all(paint, 'srgbClr')[0]?.getAttribute('val');
      const scheme = all(paint, 'schemeClr')[0]?.getAttribute('val') ?? 'bg1', swatch = all(all(styles, 'clrScheme')[0], map?.getAttribute(scheme) ?? scheme)[0]?.children[0];
      const color = (exact ?? swatch?.getAttribute('lastClr') ?? swatch?.getAttribute('val') ?? 'FFFFFF').toUpperCase();
      const [red, green, blue] = [0, 2, 4].map(i => parseInt(color.slice(i, i + 2), 16));
      theme = Object.keys(LOOKS).find(key => hex(palette(key).bg) === color || BEFORE[key] === color) ?? (red * .3 + green * .59 + blue * .11 < 128 ? 'Aurora' : 'Paper');
    }
    const colors = palette(theme), items = [], marked = x => all(x, 'cNvPr')[0]?.getAttribute('name') ?? '', ours = all(page, 'grpSp').some(x => marked(x).startsWith('Open Knots '));
    const spot = (xfrm, move) => {
      const off = child(xfrm, 'off'), ext = child(xfrm, 'ext');
      if (!off || !ext) return null;
      const [x, y, w, h] = [...move(Number(off.getAttribute('x')) / EMU, Number(off.getAttribute('y')) / EMU), ext.getAttribute('cx') / EMU * move.w, ext.getAttribute('cy') / EMU * move.h];
      return { x: x * scale + shift[0], y: y * scale + shift[1], w: Math.max(.2, w * scale), h: Math.max(.2, h * scale) };
    };
    // What comes on with a click here also comes on with a click in the Builder. Other effects are left out.
    const waits = new Map();
    let count = 0, step;
    for (const effect of all(all(page, 'timing')[0], 'cTn')) {
      if (effect.getAttribute('nodeType') === 'clickEffect') count++;
      if (count && effect.getAttribute('presetClass') === 'entr') for (const aim of all(effect, 'spTgt')) if (!waits.has(aim.getAttribute('spid'))) waits.set(aim.getAttribute('spid'), Math.min(count, MAX_ITEMS));
    }
    const push = item => items.length < MAX_ITEMS ? items.push({ id: newId(), ...item, ...(step && { step }) }) : skip('extra item');
    const readText = (shape, move) => {
      const ph = all(child(shape, 'nvSpPr'), 'ph')[0], body = child(shape, 'txBody'), kind = ph?.getAttribute('type') ?? (ph ? 'body' : '');
      if (['dt', 'ftr', 'sldNum'].includes(kind)) return;
      const lines = body ? all(body, 'p') : [], words = lines.map(said);
      if (!words.join('').trim()) { if (!ph) skip('shape'); return; }
      // A placeholder takes its place and size from the layout, and then from the master.
      const group = value => ({ ctrTitle: 'title', subTitle: 'body', obj: 'body' })[value] ?? value;
      const like = ph ? [layout.page, master.page].map(x => all(x, 'sp').find(y => {
        const other = all(child(y, 'nvSpPr'), 'ph')[0];
        return other && (ph.hasAttribute('idx') && x === layout.page ? other.getAttribute('idx') === ph.getAttribute('idx') : group(other.getAttribute('type') ?? 'body') === group(kind));
      })).filter(Boolean) : [];
      const family = [shape, ...like], place = family.map(x => spot(child(x, 'spPr', 'xfrm'), move)).find(Boolean);
      if (!place) return skip('text without a place');
      const first = lines.find((_, i) => words[i].trim()), run = all(first, 'rPr')[0];
      const levels = [...family.map(x => child(x, 'txBody', 'lstStyle', 'lvl1pPr')), ph && child(all(master.page, 'txStyles')[0], group(kind) === 'title' ? 'titleStyle' : 'bodyStyle', 'lvl1pPr')];
      const of = attribute => [run, ...levels.map(x => child(x, 'defRPr'))].map(x => x?.getAttribute(attribute)).find(Boolean);
      const align = [child(first, 'pPr'), ...levels].map(x => x?.getAttribute('algn')).find(Boolean);
      const shrink = Number(all(body, 'normAutofit')[0]?.getAttribute('fontScale') ?? 100000) / 100000, points = Math.min(200, Math.max(8, Math.round(Number(of('sz') ?? 1800) / 100 * shrink * scale)));
      const frame = child(body, 'bodyPr'), inset = side => Number(frame?.getAttribute(side) ?? (side[0] === 'l' || side[0] === 'r' ? 91440 : 45720)) / EMU * scale;
      const box = { x: place.x + inset('lIns'), y: place.y + inset('tIns'), w: Math.max(.2, place.w - inset('lIns') - inset('rIns')), h: Math.max(.2, place.h - inset('tIns') - inset('bIns')) };
      const fill = child(shape, 'spPr', 'solidFill'), filled = fill && lines.length === 1, own = value => ['accent', 'second', ...(ours ? ['bg'] : [])].find(key => hex(colors[key]) === value?.toUpperCase()) ?? 'ink';
      // Words set in the middle or at the bottom of a tall box start lower down.
      const anchor = family.map(x => child(x, 'txBody', 'bodyPr')?.getAttribute('anchor')).find(Boolean), rows = words.join('\n').split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length * points / 144 / box.w)), 0);
      const drop = filled || !['ctr', 'b'].includes(anchor) ? 0 : Math.max(0, box.h - rows * points * 1.2 / 72) * (anchor === 'b' ? 1 : .5);
      const bullets = group(kind) === 'body' && kind !== 'subTitle' && lines.length > 1, outline = child(run, 'ln');
      push({ type: 'text', ...(filled ? place : box), y: (filled ? place.y : box.y) + drop, h: (filled ? place.h : box.h) - drop,
        text: words.map((line, i) => bullets && line.trim() && !child(lines[i], 'pPr', 'buNone') ? '• ' + line : line).join('\n').trim().slice(0, 5000), size: points,
        bold: of('b') === '1', italic: of('i') === '1', align: { ctr: 'center', r: 'right' }[align] ?? 'left',
        font: /times|georgia|garamond|cambria|serif|palatino|baskerville/i.test(child(run, 'latin')?.getAttribute('typeface') ?? '') ? 'Times New Roman' : 'Arial',
        color: own(all(filled ? fill : outline ?? child(run, 'solidFill'), 'srgbClr')[0]?.getAttribute('val')), effect: filled ? 'box' : outline ? 'outline' : all(run, 'glow').length ? 'glow' : 'none' });
    };
    const readPicture = async (pic, move) => {
      const place = spot(child(pic, 'spPr', 'xfrm'), move), video = all(child(pic, 'nvPicPr'), 'videoFile')[0], alt = all(pic, 'cNvPr')[0]?.getAttribute('descr') ?? '';
      const target = rels.get(related(video ?? all(pic, 'blip')[0])), extension = target?.path.split('.').pop().toLowerCase();
      const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4' }[extension], file = !target?.outside && target && zip.file(target.path);
      const what = video ? 'video' : 'picture';
      if (!place || !type?.startsWith(video ? 'video' : 'image') || !file) return skip(what);
      if (!seen.has(target.path)) {
        try { const id = newId(); media[id] = await readMedia(new File([await unpack(file)], target.path.split('/').pop(), { type })); seen.set(target.path, id); } catch { return skip(what); }
      }
      push({ type: video ? 'video' : 'image', media: seen.get(target.path), alt, ...place });
    };
    const readChart = async (path, place) => {
      const chart = await read(path), plots = [...child(chart?.documentElement, 'chart', 'plotArea')?.children ?? []].filter(x => all(x, 'ser').length), plot = plots[0];
      const points = (node, count) => { const list = Array(count).fill(null); for (const pt of all(node, 'pt')) list[Number(pt.getAttribute('idx'))] = child(pt, 'v')?.textContent ?? null; return list; };
      const series = plots.flatMap(x => [...x.children].filter(y => y.localName === 'ser')), count = Math.max(0, ...plots.flatMap(x => all(x, 'ptCount')).map(x => Number(x.getAttribute('val'))));
      if (!series.length || !count || count > MAX_ROWS || !series.every(x => child(x, 'val'))) return skip('chart');
      let columns = series.map((x, i) => [all(child(x, 'tx'), 'v')[0]?.textContent ?? 'Series ' + (i + 1), points(child(x, 'val'), count).map(v => v === null || v === '' ? null : Number(v))]);
      // Grouped labels, such as months under years, become one label each. Dates are stored as day numbers.
      const names = child(series[0], 'cat'), levels = all(names, 'lvl').map(x => points(x, count)), dated = clockwork(all(names, 'formatCode')[0]?.textContent ?? '') === 'date';
      const early = ['1', 'true'].includes(child(chart.documentElement, 'date1904')?.getAttribute('val') ?? '') ? 1462 : 0;
      const grouped = i => levels.map((list, k) => k ? list.slice(0, i + 1).findLast(v => v !== null) : list[i]).reverse().filter(v => v != null).join(' ');
      let labels = (levels.length ? Array.from({ length: count }, (_, i) => grouped(i) || null) : points(names, count).map(v => dated && Number(v) >= 61 ? toDate(Number(v) + early) : v)).map((v, i) => v ?? String(i + 1)), kind = plot.localName === 'lineChart' ? 'line' : child(plot, 'barDir')?.getAttribute('val') === 'bar' ? 'bar' : 'column';
      const heading = all(child(chart.documentElement, 'chart', 'title'), 'p').map(said).join(' ').replaceAll('\n', ' ').trim();
      const steps = columns.map(c => c[0]).join() === 'Base,Total,Added,Removed';
      if (!steps && (plots.length > 1 || series.length > MAX_SERIES || !['barChart', 'lineChart'].includes(plot.localName) || /stacked/i.test(child(plot, 'grouping')?.getAttribute('val') ?? ''))) redrawn++;
      if (steps) {
        columns = [['Members', columns[1][1].map((v, i) => v || columns[2][1][i] - columns[3][1][i])]];
        labels = labels.map(label => label.replace(/\n[^\n]*$/, '')); kind = 'bridge';
      }
      // The highlighted bar is the one in the accent color.
      const bright = columns.length === 1 && all(series[0], 'dPt').find(x => all(child(x, 'spPr', 'solidFill'), 'srgbClr')[0]?.getAttribute('val').toUpperCase() === hex(colors.accent)), mark = bright ? labels[Number(child(bright, 'idx').getAttribute('val'))] : '';
      const table = addTable(steps ? 'Membership change' : heading || 'Slide ' + (n + 1) + ' chart', [[steps ? 'Line' : 'Label', ...columns.map(c => c[0])], ...labels.map((label, i) => [label, ...columns.map(c => c[1][i])])]);
      if (!table) return skip('chart');
      push({ type: 'chart', table: table.name, kind, title: steps ? heading.replace(/ \((scale starts at|last figure is off by) [^)]*\)/g, '') : heading, label: table.columns[0], values: table.columns.slice(1, 1 + MAX_SERIES), ...(mark && { mark }), ...place });
    };
    // Where the parts of a group stand on the slide.
    const inner = (group, move) => {
      const xfrm = child(group, 'grpSpPr', 'xfrm'), get = (part, a) => Number(child(xfrm, part)?.getAttribute(a) ?? 0) / EMU;
      const wide = get('chExt', 'cx') ? get('ext', 'cx') / get('chExt', 'cx') : 1, high = get('chExt', 'cy') ? get('ext', 'cy') / get('chExt', 'cy') : 1;
      return Object.assign((x, y) => move(get('off', 'x') + (x - get('chOff', 'x')) * wide, get('off', 'y') + (y - get('chOff', 'y')) * high), { w: move.w * wide, h: move.h * high });
    };
    // A drawing this app made. Counted dots are read from the words beside them.
    const readDrawing = (group, move) => {
      const [kind, color, ground, ...more] = marked(group).split(' ').slice(2), place = spot(child(group, 'grpSpPr', 'xfrm'), move);
      if (!place) return skip('shape');
      if (kind === 'number') { [...group.children].filter(x => child(x, 'txBody')).forEach(x => readText(x, inner(group, move))); return; }
      if (kind !== 'people' && kind !== 'road') return Object.hasOwn(ARTS, kind) && [color, ground].every(x => Object.hasOwn(colors, x)) ? push({ type: 'art', kind, color, ground, ...place }) : skip('shape');
      const moving = kind === 'road', lines = [...group.children].filter(x => child(x, 'txBody')).map(x => [said(child(x, 'txBody', 'p')), all(x, 'rPr')[0]?.getAttribute('b') === '1']), [[heading], ...rows] = lines, grid = [];
      for (let i = 0; i + 1 < rows.length; i += 2) { const [, value, goal] = (moving ? /^(-?[\d,.]+)(?: of ([\d,.]+)|, no goal)?$/ : /^([\d,]+)$/).exec(rows[i + 1][0]) ?? [], n = v => v === undefined ? null : Number(v.replaceAll(',', '')); grid.push([rows[i][0], n(value), ...(moving ? [n(goal)] : [])]); }
      const table = grid.length ? addTable(heading, [['Label', heading, ...(moving ? ['Goal'] : [])], ...grid]) : null, bold = rows.findIndex((x, i) => x[1] && (!moving || i % 2)) & (moving ? ~1 : ~0);
      if (table) push({ type: 'chart', kind, ...(moving && { road: readRoad([ground, ...more].join(' ')), ...(Object.hasOwn(THINGS, color) && { thing: color }), ...(color === 'own' && { own: true }), goal: table.columns[2] }), table: table.name, title: heading, label: table.columns[0], values: [table.columns[1]], ...(bold >= 0 && { mark: rows[bold][0] }), ...place }); else skip('chart');
    };
    const walk = async (parent, move) => {
      for (const node of parent.children) {
        if (parent.localName === 'spTree') step = waits.get(all(node, 'cNvPr')[0]?.getAttribute('id'));
        if (node.localName === 'sp') readText(node, move);
        else if (node.localName === 'pic') await readPicture(node, move);
        else if (node.localName === 'AlternateContent') { const other = child(node, 'Fallback') ?? child(node, 'Choice'); if (other) await walk(other, move); }
        else if (node.localName === 'cxnSp') skip('shape');
        else if (node.localName === 'grpSp' && marked(node).startsWith('Open Knots ')) readDrawing(node, move);
        else if (node.localName === 'grpSp') {
          await walk(node, inner(node, move));
        } else if (node.localName === 'graphicFrame') {
          const place = spot(child(node, 'xfrm'), move), grid = all(node, 'tbl')[0], chart = all(node, 'chart')[0];
          if (!place) skip('graphic');
          else if (grid) {
            const cells = [...grid.children].filter(x => x.localName === 'tr').map(row => [...row.children].filter(x => x.localName === 'tc').map(cell => all(cell, 'p').map(said).join('\n')));
            const more = /^\+ (\d+) more rows$/.exec(cells.at(-1)?.[0]?.trim() ?? '');
            if (more && cells.at(-1).slice(1).every(value => !value)) { cells.pop(); left['table row'] = (left['table row'] ?? 0) + Number(more[1]); }
            let table = null;
            try { table = addTable('Slide ' + (n + 1) + ' table', cells); } catch { /* An empty or very wide table is counted below. */ }
            if (table) push({ type: 'table', table: table.name, ...place }); else skip('table');
          } else if (chart) await readChart(rels.get(related(chart))?.path ?? '', place);
          else skip('diagram');
        }
      }
    };
    const tree = all(page, 'spTree')[0];
    if (tree) await walk(tree, Object.assign((x, y) => [x, y], { w: 1, h: 1 }));
    const speech = all(await read(linked(rels, 'notesSlide') ?? ''), 'sp').find(x => all(x, 'ph')[0]?.getAttribute('type') === 'body');
    // A person's own pictures were written on top of their road. They go back to it when they still stand on it.
    for (const it of items.filter(x => x.own)) {
      delete it.own;
      const on = items.filter(x => x.type === 'image' && x.x >= it.x - .01 && x.y >= it.y - .6 && x.x + x.w <= it.x + it.w + .01 && x.y + x.h <= it.y + it.h + .01 && x.h <= 1.2 && x.w <= 1.2).slice(0, tables.find(t => t.name === it.table).rows.length);
      if (!on.length) continue;
      it.media = on[0].media;
      items.splice(0, items.length, ...items.filter(x => !on.includes(x)));
    }
    slides.push({ notes: speech ? all(speech, 'p').map(said).join('\n').trim().slice(0, 5000) : '', items });
  }
  const look = slides.flatMap(s => s.items).find(x => x.type === 'art' && x.kind !== 'block')?.kind ?? 'plain';
  return { project: { title: name.slice(0, 80), theme, look, tables, slides, media }, left, redrawn };
}
