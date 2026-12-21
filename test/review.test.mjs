import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../review-store.mjs';
const deck={org:'west',level:'mission',period:'2026 Q3',slides:[{key:'baptism',total:20,values:[5,5,10],partial:false}]};
test('review permissions are separated and scoped to one snapshot',()=>{
 const api=createStore();
 const a=api('publish',{...deck,notes:'private'});
 const b=api('publish',{...deck,org:'east'});
 assert.deepEqual(api('read',{token:a.viewer}).deck,deck);
 assert.equal(api('decide',{token:a.viewer,decision:1}),null);
 assert.equal(api('decide',{token:a.reviewer,decision:2}).decision,'Needs revision');
 assert.equal(api('read',{token:b.owner}).decision,'Pending');
 assert.equal(api('revoke',{token:a.reviewer}),null);
 assert.ok(api('revoke',{token:a.owner}).revoked);
 assert.equal(api('read',{token:a.viewer}),null);
});
test('expiry and invalid aggregate checks',()=>{
 let now=0;
 const api=createStore(()=>now);
 const {viewer}=api('publish',deck);
 now+=900000;
 assert.equal(api('read',{token:viewer}),null);
 for(const total of [1,4,19,null])assert.equal(api('publish',{...deck,slides:[{...deck.slides[0],total}]}),null);
});
import {roster} from '../access.mjs';
import {createHash} from 'node:crypto';
test('roster enforces organization and role on publishing, reading and reviewing',()=>{
  const keys=['1','2','3','4'].map(v=>v.repeat(64));
  const records=keys.map((value,i)=>({digest:createHash('sha256').update(value).digest('hex'),
    org:i===3?'east':'west',level:'mission',role:['owner','viewer','reviewer','viewer'][i]}));
  const api=createStore(Date.now,roster(records));
  assert.equal(api('publish',deck),null);
  assert.equal(api('publish',{...deck,access:keys[1]}),null);
  assert.equal(api('publish',{...deck,org:'east',access:keys[0]}),null);
  const snapshot=api('publish',{...deck,access:keys[0]});
  assert.equal(api('read',{token:snapshot.viewer,access:keys[3]}),null);
  assert.equal(api('read',{token:snapshot.viewer,access:keys[1]}).role,'viewer');
  assert.equal(api('decide',{token:snapshot.reviewer,access:keys[1],decision:1}),null);
  assert.equal(api('decide',{token:snapshot.reviewer,access:keys[2],decision:1}).decision,'Checked');
  assert.throws(()=>roster([]));
});
