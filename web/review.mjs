import {METRICS} from './model.mjs';
const sessions=new Map();
async function send(op,data){
  let r;
  try{r=await fetch('/review/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});}
  catch{throw Error('The review service did not answer. Check that Open Knots is still running on this computer.');}
  if(!r.ok)throw Object.assign(Error('Code unavailable or expired. Check the code or start a new review.'),{answered:true});
  return r.json();
}
export function reviewPanel({element,action,text,toolbar},scope,slides,ready){
  const panel=element('section','review-panel');
  panel.append(text('Local review · practice figures only','stat-label'));
  if(document.documentElement.dataset.edition){
    panel.append(text('Start the server edition for 15-minute viewer and reviewer codes on this computer.'));return panel;
  }
  const key=element('input','action');
  key.type='password';key.autocomplete='off';
  const identity=element('label','field','Organization access key',key);
  const mode=text('Checking server mode…','hint');
  panel.append(mode,identity);
  fetch('/review-mode').then(r=>r.text()).then(value=>{
    identity.hidden=value!=='roster';
    mode.textContent=value==='roster'?'Roster enabled · Enter your key and use the code for your role.':'Practice mode · No organization authentication.';
  }).catch(()=>{mode.textContent='Review service offline.';});
  const call=(op,data)=>send(op,{...data,access:key.value.trim()});
  panel.append(text('Each code opens one fixed snapshot. Only the reviewer can mark a decision. In practice mode a code alone grants access. No titles or notes are sent. The organization code is included.'));
  const out=element('div','feedback');
  out.setAttribute('aria-live','polite');
  const slot=[scope.union,scope.level,scope.entity,scope.period].join('|');
  const input=element('input','action');
  input.type='password';input.autocomplete='off';input.placeholder='Paste a review code';
  function task(name,fn){
    const b=action(name,async()=>{
      b.disabled=true;
      try{await fn();}catch(err){out.replaceChildren(text(err.message));}
      finally{b.disabled=false;}
    });
    return b;
  }
  async function open(token){
    const data=await call('read',{token});
    const {org,level,period,slides}=data.deck;
    out.replaceChildren(text(level+' · '+org+' · '+period),text('Practice snapshot · '+data.decision));
    for(const s of slides)out.append(text(METRICS[s.key][0]+' · '+(s.total??'Withheld')+(s.partial?' (partial)':'')));
    if(data.role==='reviewer'){
      for(const [i,label] of ['Checked','Needs revision'].entries())out.append(task(label,async()=>{
        await call('decide',{token,decision:i+1});await open(token);
      }));
    }
  }
  const host=element('div','host');
  function show(){
    host.replaceChildren();
    const record=sessions.get(slot);
    if(record && record.expires>Date.now()){
      host.append(text('Expires '+new Date(record.expires).toLocaleTimeString()+'. New imports do not update this copy.'));
      for(const role of ['viewer','reviewer']){
        const field=element('input','action');
        field.readOnly=true;field.value=record[role];field.onclick=()=>field.select();
        host.append(element('label','field',role+' code',field));
      }
      // Codes the service no longer knows, for example after a restart, make room for new ones.
      const owned=async work=>{try{return await work();}catch(err){if(err.answered&&identity.hidden){sessions.delete(slot);show();}throw err;}};
      host.append(toolbar(task('Check status',()=>owned(()=>open(record.owner))),task('Revoke',async()=>{
        await owned(()=>call('revoke',{token:record.owner}));sessions.delete(slot);out.replaceChildren(text('Revoked'));show();
      })));
    } else if(ready){
      host.append(task('Create review codes',async()=>{
        const result=await call('publish',{org:scope.entity,level:scope.level,period:scope.period,
          slides:slides.map(({key,values,total,partial})=>({key,values,total,partial}))});
        sessions.set(slot,result);show();
      }));
    } else host.append(text('Approve the quarter first.'));
  }
  show();
  panel.append(host,element('label','field','Open a snapshot',input),task('Open review',()=>open(input.value.trim())),out);
  return panel;
}
