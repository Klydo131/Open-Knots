import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stories,moveSlide,previous,narration} from '../web/story.mjs';
const scope={union:'u',level:'church',entity:'c',period:'2026 Q1'};
const rows=['2025-10','2025-11','2025-12','2026-01','2026-02','2026-03'].map((d,i)=>({
  union:'u',church:'c',mission:'m',reporter:'register',metric:'baptism',date:d+'-02',count:i+5
}));
test('quarter rollover, unit isolation and approval',()=>{
  assert.equal(previous(scope.period),'2025 Q4');
  assert.equal(stories(rows,scope,false)[0].compare,'');
  const [s]=stories([...rows,{...rows[0],church:'elsewhere'}],scope,true);
  assert.equal(s.compare,'9 more than 2025 Q4');
  assert.match(narration(s,scope.period),/9 more/);
});
test('no comparison with withheld or incomplete months',()=>{
  for(const i of [0,4]){
    assert.equal(stories(rows.filter((r,j)=>i!==j),scope,true)[0].compare,'');
    assert.equal(stories(rows.map((r,j)=>j===i?{...r,count:2}:r),scope,true)[0].compare,'');
  }
});
test('slide reordering is bounded and leaves the input unchanged',()=>{
  const order=['a','b','c'];
  assert.deepEqual(moveSlide(order,2,0),['c','a','b']);
  assert.deepEqual(moveSlide(order,-1,0),order);
  assert.deepEqual(order,['a','b','c']);
});
