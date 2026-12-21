import {randomBytes} from 'node:crypto';
import {METRICS} from './web/model.mjs';
const key=()=>randomBytes(32).toString('hex');
const valid=n=>n===null||n===0||(Number.isInteger(n)&&n>=5&&n<=15000);
export const decisions=['Pending','Checked','Needs revision'];
export function createStore(clock=Date.now,authenticate=null) {
  const records=new Map();
  return function access(op,input){
    const account=authenticate?.(input.access);
    if(authenticate && !account)return null;
    const now=clock();
    for(const [token,r] of records) if(r.expires<=now) records.delete(token);
    if(op==='publish'){
      const {org,level,period,slides}=input;
      if(records.size>=32||!['church','mission','union'].includes(level)||
        typeof org!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(org)||
        typeof period!=='string'||!/^20\d\d Q[1-4]$/.test(period)||
        !Array.isArray(slides)||slides.length<1||slides.length>7) return null;
      if(account && (account.level!==level||account.org!==org||account.role!=='owner'))return null;
      const clean=[];
      for(const {key:metric,total,values,partial} of slides){
        if(typeof metric!=='string'||!Object.hasOwn(METRICS,metric)||!valid(total)||
          typeof partial!=='boolean'||clean.some(s=>s.key===metric))return null;
        if(values!==null && (!Array.isArray(values)||values.length!==3||
          !values.every(valid)||partial!==values.includes(null)||values.every(v=>v===null)||
          total!==values.reduce((n,v)=>n+(v??0),0))) return null;
        clean.push({key:metric,total,values,partial});
      }
      const owner=key(),viewer=key(),reviewer=key();
      const expires=now+15*60*1000;
      records.set(owner,{creator:account?.digest,viewer,reviewer,expires,deck:{org,level,period,slides:clean},decision:0});
      return {owner,viewer,reviewer,expires};
    }
    for(const [owner,r] of records){
      const role=owner===input.token?'owner':r.viewer===input.token?'viewer':r.reviewer===input.token?'reviewer':null;
      if(!role)continue;
      if(account && (account.org!==r.deck.org || account.level!==r.deck.level ||
        account.role!==role || (role==='owner' && account.digest!==r.creator)))return null;
      if(op==='revoke'&&role==='owner'){records.delete(owner);return {revoked:true};}
      if(op==='decide'&&role==='reviewer'&&[1,2].includes(input.decision))r.decision=input.decision;
      else if(op!=='read')return null;
      return {role,expires:r.expires,decision:decisions[r.decision],deck:r.deck};
    }
    return null;
  };
}
