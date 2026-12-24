import { MADE, MARK } from './comfort.mjs';
import {METRICS,slideData} from './model.mjs';
import {monthlyStory,themes} from './slides.mjs';
import {plain,writeDeck} from './office.mjs';

export function previous(period) {
  const [year,q] = period.split(' Q').map(Number);
  return q === 1 ? (year-1)+' Q4' : year+' Q'+(q-1);
}
export function stories(rows,scope,approved) {
  const period = previous(scope.period);
  const prior = approved ? slideData(rows,{...scope,period}) : [];
  return slideData(rows,scope).map(s=>{
    const old = prior.find(v=>v.key===s.key);
    const ok = old && !old.partial && !s.partial && old.values && s.values &&
      old.total !== null && s.total !== null;
    const delta = ok ? s.total-old.total : null;
    const compare = !ok ? '' : delta === 0 ? 'Unchanged from '+period :
      Math.abs(delta)+(delta>0?' more than ':' fewer than ')+period;
    return {...s,compare,priorTotal:ok?old.total:null};
  });
}
// Notes, order, title and hidden slides belong to one report. Switching reports puts them away and
// coming back restores them. A new quarter of the same organization keeps the title.
const personal = ['title','showName','omit','order','notes'];
export function enterScope(e) {
  const who = [e.union,e.level,e.entity].join('|'), scope = e.period+'|'+who;
  if (e.scope === scope) return false;
  const before = Object.fromEntries(personal.filter(key=>e[key] !== undefined).map(key=>[key,e[key]]));
  if (e.scope) (e.kept ||= {})[e.scope] = before;
  for (const key of personal) delete e[key];
  const { title, showName } = e.who === who ? before : {};
  Object.assign(e,e.kept?.[scope] ?? {...(title !== undefined && {title}),...(showName !== undefined && {showName})});
  e.scope = scope; e.who = who;
  return true;
}
export function moveSlide(keys,from,to) {
  const order = [...keys];
  if ([from,to].every(i=>Number.isInteger(i)&&i>=0&&i<order.length)) {
    order.splice(to,0,order.splice(from,1)[0]);
  }
  return order;
}
export function narration(s,period) {
  const line=monthlyStory(s,period).headline;
  const question = !s.values ? 'Keep the monthly breakdown private.' :
    s.partial ? 'Which monthly records still need confirmation?' :
    'Were all expected reports received on time?';
  return [METRICS[s.key][0]+'.',line+'.',s.compare && s.compare+'.',question].filter(Boolean).join(' ');
}

export async function makeDeck(slides,config,notes) {
  const ppt = new PptxGenJS(),charts=[];
  ppt.layout='LAYOUT_WIDE';
  ppt.author='Open Knots';
  ppt.title=plain(config.title);
  const [bg,,accent,blue,fg]=themes[config.theme].map(v=>v.slice(1));
  ppt.defineSlideMaster({title:MADE,objects:[{image:{x:12.97,y:7.14,w:.24,h:.24,data:'image/png;base64,'+MARK}}]});
  slides.forEach((s,i)=>{
    const page=ppt.addSlide({masterName:MADE});
    page.background={color:bg};
    const label=METRICS[s.key][0];
    const {months,headline}=monthlyStory(s,config.period);
    function text(str,x,y,w,h,size,color=fg,align='left'){
      page.addText(plain(String(str)),{x,y,w,h,fontFace:'Arial',fontSize:size,color,align,
        margin:0,bold:size>=25,fit:'shrink',valign:'middle',breakLine:false});
    }
    text(config.period+'   /   '+config.status,0.7,.44,5,.42,17,accent);
    text(config.label,6,.44,6.6,.42,16,fg,'right');
    text(headline,.7,1.1,12,1,32);
    text(label,.7,2.62,4.9,.54,20,accent);
    text(s.total??'Withheld',.65,3.2,4.9,1.45,s.total===null?34:74);
    text(s.partial?'Reported months only':'Quarter total',.7,4.8,4.9,.48,18);
    if(s.compare && config.compare) text(s.compare,.7,5.48,5,.5,16,accent);
    if(s.values && !s.partial){
      page.addChart(config.style==='Line' ? ppt.ChartType.line : ppt.ChartType.bar,
        structuredClone(charts[charts.push([{name:label,labels:months,values:s.values}])-1]),{x:5.65,y:2.25,w:6.9,h:3.95,
          barDir:'col',showValue:true,showLegend:false,showTitle:false,
          chartColors:[accent,blue,accent],catAxisLabelColor:fg,catAxisLabelFontSize:16,
          valAxisMinVal:0,valAxisHidden:true,valGridLine:{style:'none'},
          showCatName:false,dataLabelColor:fg,dataLabelPosition:config.style==='Line'?'t':'outEnd',
          dataLabelFormatCode:'0',dataLabelFontBold:true,dataLabelFontSize:18,
          valAxisMaxVal:Math.max(1,...s.values)*1.32,showMarker:true,lineSize:3,
          altText:chartAltText(s,config.period)});
    } else if (s.values) {
      months.forEach((month,k)=>text(month+'    '+(s.values[k]??'No data'),6,2.7+k,6,.75,24));
    } else text('Monthly figures withheld',6,3.25,6,1,22);
    text(config.title||'Membership report',.7,6.72,7,.4,14);
    text('Open Knots    /    Church register       '+(i+1)+' of '+slides.length,7.8,6.72,4.8,.4,13,fg,'right');
    page.addNotes(plain([narration({...s,compare:config.compare?s.compare:''},config.period),notes[s.key]||''].join('\n')));
  });
  return writeDeck(ppt,charts);
}

// Keys follow PowerPoint's slide show shortcuts, so a clicker or habit carries over:
// https://support.microsoft.com/en-us/topic/use-keyboard-shortcuts-to-deliver-powerpoint-presentations-1524ffce-bd2a-45f4-9a7f-f18b992b93a0
const keyActions = {
  next: ['ArrowRight','ArrowDown','PageDown',' ','Enter','n','N'],
  previous: ['ArrowLeft','ArrowUp','PageUp','Backspace','p','P'],
  first: ['Home'], last: ['End'],
  black: ['b','B','.'], white: ['w','W',','],
};
export function presentAction(key) {
  return Object.keys(keyActions).find(name => keyActions[name].includes(key)) ?? null;
}
// Enter and Space press the button that has focus. Only elsewhere do they move the show.
export function keyAction(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  return ['Enter',' '].includes(event.key) && event.target?.closest?.('button,video') ? null : presentAction(event.key);
}
// Stops at the first and last slide instead of wrapping, as a slide show does.
export function stepIndex(index, action, count) {
  if (!Number.isInteger(count) || count < 1) return 0;
  const target = action === 'next' ? index + 1 : action === 'previous' ? index - 1 :
    action === 'first' ? 0 : action === 'last' ? count - 1 : index;
  return Math.min(count - 1, Math.max(0, target));
}
export function speakerNotes(s, period, compare, custom = '') {
  return [narration({ ...s, compare: compare ? s.compare : '' }, period), custom.trim()].filter(Boolean).join('\n\n');
}
// A text alternative for an exported chart, built only from values that are shown.
export function chartAltText(s, period) {
  const { months, headline } = monthlyStory(s, period);
  if (!s.values) return METRICS[s.key][0] + ', ' + period + ': monthly figures withheld.';
  const parts = months.map((month, i) => month + ' ' + (s.values[i] ?? 'no data'));
  return METRICS[s.key][0] + ', ' + period + '. ' + headline + '. ' + parts.join(', ') + '.';
}
