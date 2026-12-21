import { METRICS } from './model.mjs';

export const themes = {
  Aurora: ['#09162f','#103e60','#76ffe0','#619dff','#eefaff'],
  Ember: ['#26122b','#702846','#ffe29b','#ff8078','#fff9ee'],
  Iris: ['#160f3c','#473395','#f4bbff','#939dff','#ffffff'],
  Paper: ['#ffffff','#e1ecff','#006456','#3150ba','#142344']
};

export function monthlyStory(slide,period) {
  const start = (Number(period.at(-1)) - 1) * 3;
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').slice(start,start+3);
  const v = slide.values;
  let headline;
  if (!v) headline = 'Small counts limit what we can show';
  else if (v.includes(null)) headline = 'Records cover '+v.filter(n=>n !== null).length+' of 3 months';
  else if (v[0] === v[1] && v[1] === v[2]) headline = 'All three months recorded '+v[0];
  else if ((v[0]<v[1] && v[1]<v[2]) || (v[0]>v[1] && v[1]>v[2])) {
    headline = 'Counts '+(v[0]<v[2]?'rose':'fell')+' each month, from '+v[0]+' to '+v[2];
  } else {
    const peak = Math.max(...v);
    const leaders = months.filter((_,i)=>v[i] === peak);
    headline = leaders.join(' and ')+(leaders.length===1?' had the highest count at ':' tied at ')+peak;
  }
  return { months, headline };
}

export function drawSlide(canvas, slide, config, width = 3840) {
  const { period, label, style, depth, theme, title, status, number } = config;
  const [base, glow, mint, blue, ink] = themes[theme];
  canvas.width = width;
  canvas.height = width * 9 / 16;
  const c = canvas.getContext('2d');
  c.scale(width / 1600, width / 1600);
  function gradient(x, y, dx, dy, ...colors) {
    const g = c.createLinearGradient(x,y,dx,dy);
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  }
  function write(str,x,y,size,color=ink,weight=600,align='left',max=1400) {
    c.font = weight + ' ' + size + 'px "Instrument Sans", sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(str,x,y,max);
  }
  c.fillStyle = gradient(0,0,1550,920,base,base,glow);
  c.fillRect(0,0,1600,900);
  if(theme!=='Paper'){
    const light=c.createRadialGradient(1380,260,0,1380,260,780);
    light.addColorStop(0,mint+'2b');light.addColorStop(1,blue+'00');
    c.fillStyle=light;c.fillRect(0,0,1600,900);
  }
  // Layered contours frame the data without passing through its labels.
  for (let i=0;i<65;i++) {
    c.beginPath();
    c.moveTo(-20,690+i*3);
    c.bezierCurveTo(500,390+i*7,1040,1290-i*3,1650,550+i*6);
    c.strokeStyle = gradient(0,0,1600,0,blue+'44',mint+'12',mint+'55');
    c.lineWidth = 1.25;
    c.stroke();
  }
  write(period.toUpperCase()+'    /    '+status.toUpperCase(),90,94,30,mint,650);
  write(label,1510,94,32,ink,550,'right',750);
  const {months,headline} = monthlyStory(slide,period);
  const focus=config.layout==='Focus',ledger=config.layout==='Ledger';
  write(focus?METRICS[slide.key][0]:headline,90,218,62,ink,650,'left',1420);
  write(focus?'Recorded count':METRICS[slide.key][0],92,355,41,mint,550,'left',590);
  if(config.compare && slide.compare)write(slide.compare,96,695,34,mint,600,'left',590);
  write(slide.total === null ? 'Withheld' : slide.total.toLocaleString('en'),82,553,
    slide.total === null ? 98 : 212,ink,700,'left',570);
  write(slide.partial ? 'Reported months only' : 'Quarter total',96,624,36,ink,500);

  const alt = [status,period,label,title,headline,METRICS[slide.key][0],slide.total ?? 'Withheld',
    slide.partial ? 'Partial period' : 'Quarter total'];
  const values = slide.values;
  if (focus && values) {
    write(headline,1100,431,43,ink,650,'center',770);
    values.forEach((v,i)=>{
      const label=months[i]+'  '+(v??'No data');
      write(label,837+i*260,544,34,mint,600,'center',240);alt.push(label);
    });
  } else if(ledger && values){
    values.forEach((v,i)=>{
      const y=360+i*136;
      write(months[i],790,y,40,ink,550);
      write(v??'No data',1470,y,46,mint,650,'right');
      c.fillStyle=ink+'55';c.fillRect(790,y+33,680,2);
      alt.push(months[i]+' '+(v??'No data'));
    });
  } else if (!values) {
    write('Monthly figures withheld',1110,460,44,ink,600,'center');
    alt.push('Monthly figures withheld');
  } else {
    const max = Math.max(1,...values);
    const points = values.map((v,i) => [845+i*253,630-290*v/max*(config.progress??1)]);
    c.fillStyle = ink+'64';
    c.fillRect(723,630,750,2);
    if (style === 'Line') {
      c.strokeStyle = mint;
      c.lineWidth = 9;
      c.beginPath();
      points.forEach(([x,y],i) => {
        if (values[i] === null) return;
        if (values[i-1] == null) c.moveTo(x,y);
        else c.lineTo(x,y);
      });
      c.stroke();
    }
    points.forEach(([x,y],i) => {
      const v = values[i];
      const d = style === '3D' ? depth : 0;
      if (v !== null && style === 'Line') {
        c.fillStyle = mint;
        c.beginPath(); c.arc(x,y,15,0,Math.PI*2); c.fill();
      } else if (v > 0) {
        c.fillStyle = gradient(x,y,x,630,mint,blue);
        c.fillRect(x-74,y,148,630-y);
        if (d) {
          c.fillStyle = gradient(x-74,0,x+74,0,base+'66','#ffffff40','#ffffff00',base+'75');
          c.fillRect(x-74,y,148,630-y);
          c.fillStyle = gradient(x-74,y-d,x+74,y+d,ink,mint,blue);
          c.beginPath(); c.ellipse(x,y,74,Math.min(d,630-y),0,0,Math.PI*2); c.fill();
        }
      }
      const month = months[i];
      write(v ?? 'No data',x,y-d-32,46,ink,660,'center',220);
      write(month,x,700,36,ink,500,'center');
      alt.push(month+' '+(v ?? 'No data'));
    });
  }
  c.fillStyle = base+'ed'; c.fillRect(0,784,1600,116);
  write(title || 'Membership report',90,854,31,ink,600,'left',715);
  write('Open Knots   /   Church register',1310,854,26,ink,500,'right',470);
  write(number,1510,857,30,ink,600,'right');
  if(config.compare && slide.compare)alt.push(slide.compare);
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',alt.join(' · '));
}
