import { calm } from './comfort.mjs';
import {METRICS} from './model.mjs';
import {monthlyStory} from './slides.mjs';
import {previous,keyAction,stepIndex} from './story.mjs';

const gold='#ffda91',ice='#8ce9df',white='#fbfcf5';
const clip=x=>Math.max(0,Math.min(x,1));
const ease=x=>x*x*(3-2*x);
const count=n=>n===null?'Withheld':n.toLocaleString('en');
const prompts={
 baptism:['After baptism, what comes next?','Who will invite new members into a small group?'],
 former_member_baptism:['How can we welcome returning members?','Agree on one practical step for this week.'],
 profession_of_faith:['How will we help people feel at home?','Who will offer an invitation this week?'],
 transfer_in:['What would make a warm welcome?','Choose a team to introduce new members.'],
 transfer_out:['How can we support the handover?','Agree on a contact for the receiving church.'],
 death:['How can we support grieving families?','Arrange private pastoral follow-up.'],
 membership_removed:['What needs a private review?','Confirm the records with an authorized clerk.']
};
export function scenes(s,cfg){
 const {months,headline}=monthlyStory(s,cfg.period);
 const complete=s.values!==null&&!s.partial&&!s.values.includes(null);
 const compare=complete&&cfg.compare&&Number.isInteger(s.priorTotal);
 const unit=complete&&s.total>0&&s.total<=450;
 const question=!s.values?['What can we share responsibly?','Keep small counts and personal details private.']:
   !complete?['Which months still need records?','Confirm coverage before interpreting a change.']:prompts[s.key];
 return {unit,complete,compare,months,headline,question,
   steps:['Total','Months',...(compare?['Compare']:[]),'Discuss']};
}

// Seeded landscape is decorative. The light field alone encodes event counts.
export function landscape(w,h){
 const bg=document.createElement('canvas');bg.width=w;bg.height=h;
 const g=bg.getContext('2d');
 let seed=2026;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const sunset=w*.765, horizon=h*.837;
 const sky=g.createLinearGradient(0,0,0,h);
 for(const [t,color] of [[0,'#030e1b'],[.43,'#09283a'],[.68,'#245160'],[.82,'#d59c76'],[.84,'#476471'],[1,'#041421']])sky.addColorStop(t,color);
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 function halo(x,y,r,colors){
   const glow=g.createRadialGradient(x,y,1,x,y,r);
   colors.forEach((color,i)=>glow.addColorStop(i/(colors.length-1),color));
   g.fillStyle=glow;g.fillRect(x-r,y-r,r*2,r*2);
 }
 halo(sunset,h*.84,h*.45,['#ffcc7d','#fa976644','#f2956500']);
 halo(w*.17,h*.35,h*.56,['#15737842','#0f444200']);
 g.fillStyle='#ffebba';g.beginPath();g.arc(sunset,h*.805,h*.022,0,7);g.fill();
 for(let i=0;i<5;i++){
   g.beginPath();g.moveTo(0,horizon);
   let noise=0;
   for(let x=0;x<=w+2;x+=2){
     const u=x/w;
     noise=noise*.91+(random()-.5)*.004;
     const wave=.026*Math.sin(u*19+i*12)+.009*Math.sin(u*66+i*3)+.004*Math.sin(120*u+i);
     const z=Math.max(0,(.118-.016*i+wave+noise)*Math.min(1,Math.abs(u-.76)*8));
     g.lineTo(x,horizon-z*h);
   }
   g.lineTo(w,horizon);g.closePath();g.fillStyle=['#28485877','#253c4e9a','#142c40cb','#102738','#071c2a'][i];g.fill();
 }
 for(let j=0;j<1500;j++){
   const t=random(),x=random()*w;
   g.fillStyle=Math.abs(x-sunset)<random()*w*(.02+t*.12)?'#ffcc864c':'#07182755';
   g.fillRect(x,horizon+t*h*.163,random()*w*.024,1.7);
 }
 const veil=g.createLinearGradient(0,0,w,0);veil.addColorStop(0,'#03121edf');veil.addColorStop(.65,'#03121e25');veil.addColorStop(1,'#03121e10');
 g.fillStyle=veil;g.fillRect(0,0,w,h);
 return bg;
}
export function painter(canvas,s,cfg,portrait=false){
 const w=portrait?900:1600,h=portrait?1450:900;
 canvas.width=w;canvas.height=h;
 const bg=landscape(w,h),g=canvas.getContext('2d');
 const {unit,steps,months,compare,headline,question}=scenes(s,cfg);
 const name=METRICS[s.key][0],left=portrait?58:93;
 const x0=portrait?450:1130,cy=portrait?815:378;
 const colors=[ice,'#c3defb',gold],gap=portrait?265:251;
 const draw=(str,x,y,size,color=white,weight=550,align='left',max=w-left*2)=>{
   g.font=weight+' '+size+'px "Instrument Sans",Arial,sans-serif';g.textAlign=align;
   g.fillStyle=color;g.fillText(str,x,y,max);
 };
 const disc=(x,y,r,fill)=>{g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
 const base=portrait?946:553;
 const cols=unit?Math.ceil(Math.sqrt(Math.max(...s.values))):1;
 const pitch=Math.min(25,195/cols);
 const lights=[];
 if(unit)s.values.forEach((v,k)=>{
   for(let j=0;j<v;j++){
     const i=lights.length;
     const theta=2.399963*i, r=Math.sqrt((i+.5)/s.total)*(portrait?242:224);
     lights.push({k,i,ax:x0+Math.cos(theta)*r,ay:cy+Math.sin(theta)*r,
       bx:x0+(k-1)*gap+(j%cols-(cols-1)/2)*pitch,by:base-Math.floor(j/cols)*pitch});
   }
 });
 function dots(t,focus){
   for(const {k,i,ax,ay,bx,by} of lights){
     const a=ease(clip((t-.15*i/s.total)/.85));
     const x=ax+(bx-ax)*a,y=ay+(by-ay)*a-Math.sin(a*Math.PI)*45;
     const color=colors[k],size=Math.min(8,pitch*.32);
     g.globalAlpha=(focus<0||focus===k)?1:.22;
     disc(x,y,size*1.65,color+'20');disc(x,y,size,color);
   }
   g.globalAlpha=1;
 }
 function frame(n,t=1,focus=-1){
   const step=steps[n];
   g.drawImage(bg,0,0);
   g.fillStyle='#03162962';g.fillRect(0,0,w,h*.74);
   draw('OPEN KNOTS     /     '+cfg.period, left,portrait?75:72,portrait?28:25,ice,650);
   draw(cfg.status.toUpperCase(),w-left,portrait?75:72,portrait?28:25,gold,650,'right',300);
   draw(cfg.label,left,portrait?129:126,portrait?32:26,white,500,'left',w*.75);
   const top=portrait?229:240;
   draw(name,left,top,portrait?46:42,ice,600,'left',portrait?780:610);
   if(step==='Total'||step==='Months'){
     const detail=step==='Months'&&focus>=0&&s.values;
     const value=detail?s.values[focus]:s.total;
     draw(detail&&value===null?'No data':count(value),left-5,portrait?413:452,value===null?100:portrait?169:207,white,700,'left',portrait?760:605);
     draw(detail?months[focus]+' · '+cfg.period.slice(0,4):s.partial?'Reported months only':'Quarter total',left,portrait?480:521,portrait?38:36,white,500);
     const line=step==='Total'?(unit?'One light per recorded event':s.values?'What did the records show?':'Monthly figures are private'):headline;
     draw(line,left,portrait?556:612,portrait?36:33,gold,550,'left',portrait?775:626);
     if(unit)dots(step==='Total'?0:t,focus);
     if(step==='Months'){
       if(!s.values)draw('Breakdown withheld',x0,cy,46,white,600,'center',665);
       else s.values.forEach((v,i)=>{
         const x=x0+(i-1)*gap;
         const height=unit?Math.ceil(v/cols)*pitch:235*(v??0)/Math.max(1,...s.values);
         if(!unit&&v>0){g.fillStyle=colors[i];g.fillRect(x-52,base-height*t,104,height*t);}
         g.globalAlpha=clip((t-.57)/.43);
         draw(v??'No data',x,base-height-23,portrait?51:45,white,650,'center',227);
         draw(months[i],x,base+65,portrait?42:35,colors[i],650,'center');
         if(focus===i){g.fillStyle=colors[i];g.fillRect(x-41,base+83,82,4);}
         g.globalAlpha=1;
       });
     }else if(!unit){
       draw(s.total===null?'Withheld':s.partial?'Partial period':cfg.period,x0,cy,67,gold,550,'center',625);
     }
   }else if(step==='Compare'&&compare){
     const d=s.total-s.priorTotal;
     draw((d>0?'+':'')+d,left-4,portrait?414:456,portrait?159:177,white,700,'left',590);
     draw('Change in recorded count',left,portrait?495:534,portrait?40:34,gold,500,'left',620);
     const bx=portrait?left:770,bw=portrait?w-2*left:716;
     [s.priorTotal,s.total].forEach((v,k)=>{
       const y=(portrait?705:316)+k*(portrait?225:180);
       draw(k?cfg.period:previous(cfg.period),bx,y,37,white);
       draw(count(v),bx+bw,y,53,white,650,'right');
       g.fillStyle='#ffffff20';g.fillRect(bx,y+30,bw,42);
       g.fillStyle=k?gold:ice;g.fillRect(bx,y+30,bw*v/Math.max(s.total,s.priorTotal,1)*t,42);
     });
   }else{
     const words=question[0].split(' '),mid=Math.ceil(words.length/2);
     [words.slice(0,mid),words.slice(mid)].forEach((words,i)=>draw(words.join(' '),left,top+(i+1)*(portrait?149:121),portrait?82:103,white,620));
     draw(question[1],left,portrait?710:594,portrait?45:41,gold,520);
   }
   draw('CHURCH REGISTER     /     '+step.toUpperCase(),left,h-44,portrait?26:24,white,600);
   draw((n+1)+'  /  '+steps.length,w-left,h-44,28,white,600,'right');
 }
 return frame;
}
export function launch(s,cfg){
 const {steps,headline,question,months}=scenes(s,cfg);
 const el=(tag,value='')=>{const e=document.createElement(tag);e.textContent=value;return e;};
 const dialog=el('dialog'),wrap=el('section'),canvas=el('canvas'),nav=el('nav'),row=el('div'),live=el('p');
 dialog.className='journey';dialog.setAttribute('aria-label','Interactive data story');
 nav.setAttribute('aria-label','Story controls');
 live.setAttribute('aria-live','polite');
 canvas.setAttribute('role','img');
 const reduced={get matches(){return calm();}};
 let step=0,focus=-1,raf,draw,auto=false,timeout,quiet=!cfg.motion||reduced.matches;
 function button(parent,label,handler){
   const b=el('button',label);b.onclick=handler;parent.append(b);return b;
 }
 function stop(){auto=false;clearTimeout(timeout);play.textContent='Play';}
 function schedule(){
   clearTimeout(timeout);
   if(auto)timeout=setTimeout(()=>{
     if(step<steps.length-1)go(step+1,true);else stop();
   },6000);
 }
 function go(index,keep=false,animate=true){
   if(!keep)stop();
   cancelAnimationFrame(raf);
   const prev=step;step=clipIndex(index);focus=-1;
   const name=steps[step];
   if(!step&&document.activeElement===back)next.focus();
   back.disabled=!step;next.textContent=step===steps.length-1?'Replay':'Next →';
   tabs.forEach((b,i)=>b.setAttribute('aria-current',i===step?'step':'false'));
   const info=name==='Total'?[s.total??'Withheld',s.partial?'Reported months only':'Quarter total']:
     name==='Months'?[headline,...months.map((m,i)=>m+' '+(s.values?s.values[i]??'No data':'Withheld'))]:
     name==='Compare'?[s.compare,'Previous '+s.priorTotal,'Current '+s.total]:question;
   live.textContent=[cfg.status,cfg.period,cfg.label,METRICS[s.key][0],...info].join(' · ');
   canvas.setAttribute('aria-label',live.textContent);
   const time=performance.now();
   function tick(now){
     const t=quiet||!animate||prev===step?1:clip((now-time)/1100);
     draw(step,t,focus);
     if(t<1)raf=requestAnimationFrame(tick);
   }
   tick(time);
   if(!quiet&&animate&&prev!==step&&step!==1)canvas.animate([{opacity:.48},{opacity:1}],{duration:390});
   update();schedule();
 }
 const clipIndex=i=>Math.max(0,Math.min(steps.length-1,i));
 function select(i){
   if(step!==1||!s.values)return;
   stop();cancelAnimationFrame(raf);focus=i===focus?-1:i;draw(step,1,focus);
   live.textContent=focus<0?headline:months[i]+' · '+(s.values[i]??'No data');
 }
 const tabs=steps.map((name,i)=>button(row,name,()=>go(i)));
 const back=button(nav,'← Back',()=>go(step-1));
 const next=button(nav,'Next →',()=>go((step+1)%steps.length));
 const play=button(nav,'Play',()=>{
   if(auto){stop();cancelAnimationFrame(raf);draw(step,1,focus);return;}
   auto=true;play.textContent='Pause';if(step===steps.length-1)go(0,true);else schedule();
 });
 const motion=button(nav,quiet?'Enable motion':'Disable motion',()=>{
   quiet=!quiet;motion.textContent=quiet?'Enable motion':'Disable motion';go(step,false,false);
 });
 if(document.fullscreenEnabled)button(nav,'Full screen',async()=>{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await wrap.requestFullscreen().catch(()=>{});
 });
 button(nav,'Studio',()=>dialog.close());
 const hint=el('span','Tap a month or use keys 1–3 to highlight it.');
 canvas.onclick=e=>{
   const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*canvas.width/rect.width;
   const portrait=canvas.width===900;
   const index=Math.round((x-(portrait?450:1130))/(portrait?265:251))+1;
   if(index>=0&&index<=2)select(index);
 };
 dialog.onkeydown=ev=>{
   const act=keyAction(ev);
   if(act){
     ev.preventDefault();
     if(act==='black'||act==='white')canvas.style.visibility=canvas.style.visibility?'':'hidden';
     else {canvas.style.visibility='';const to=stepIndex(step,act,steps.length);if(to!==step)go(to);}
   }
   if(/^[123]$/.test(ev.key))select(+ev.key-1);
 };
 function resize(){
   const mobile=wrap.clientWidth<wrap.clientHeight*.96;
   wrap.classList.toggle('vertical',mobile);
   draw=painter(canvas,s,cfg,mobile);
   cancelAnimationFrame(raf);draw(step,1,focus);
 }
 const observer=new ResizeObserver(resize);
 const stage=el('div');stage.className='story-frame';stage.append(canvas);
 wrap.append(row,stage,hint,nav,live);dialog.append(wrap);document.body.append(dialog);dialog.showModal();
 function update(){hint.classList.toggle('silent',step!==1||!s.values);}
 resize();observer.observe(wrap);go(0);update();next.focus();
 dialog.onclose=()=>{
   stop();cancelAnimationFrame(raf);observer.disconnect();dialog.remove();
   document.getElementById('journey')?.focus();
 };
}
