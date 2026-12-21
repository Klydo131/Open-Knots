import test from 'node:test';
import assert from 'node:assert/strict';
import { slideData } from '../web/model.mjs';

const scope = {period:'2026 Q1',union:'north',level:'church',entity:'a'};
const entry = {union:'north',mission:'west',church:'a',date:'2026-01-12',metric:'baptism',reporter:'register',count:1};
const five = Array(5).fill(entry);
test('slides isolate organizations and periods and ignore claims',()=>{
  const rows = [...five, {...entry,church:'b'}, {...entry,mission:'east',church:'c'},
    {...entry,union:'south'}, {...entry,date:'2026-04-01'}, {...entry,reporter:'youth',count:27}];
  assert.equal(slideData(rows,scope)[0].total,5);
  assert.equal(slideData(rows,{...scope,level:'mission',entity:'west'})[0].total,6);
  assert.equal(slideData(rows,{...scope,level:'union',entity:'north'})[0].total,7);
});
test('small cells suppress the whole breakdown and small totals',()=>{
  assert.equal(slideData([entry],scope)[0].total,null);
  assert.equal(slideData([...five,{...entry,date:'2026-02-02'}],scope)[0].values,null);
});
test('missing is distinct from an explicit zero',()=>{
  assert.deepEqual(slideData([...five,{...entry,date:'2026-02-02',count:0}],scope)[0].values,[5,0,null]);
});

test('slides return only display aggregates and no record metadata', () => {
  const rows = five.map((row,i) => ({ ...row, eventRef: 'evt-' + i }));
  assert.deepEqual(slideData(rows,scope), [
    { key:'baptism', total:5, values:[5,null,null], partial:true },
  ]);
  assert.deepEqual(slideData(rows,{...scope,level:'reporter',entity:'register'}),[]);
});

test('each small positive value is withheld across all reporting levels', () => {
  for (const level of ['church','mission','union']) {
    for (let count = 1; count < 5; count++) {
      const [slide] = slideData(five.slice(0,count),{...scope,level,entity:entry[level]});
      assert.equal(slide.total,null);
      assert.equal(slide.values,null);
    }
  }
});

import {monthlyStory} from '../web/slides.mjs';
const story = values => monthlyStory({values},'2026 Q3').headline;
test('incomplete or hidden months never generate a trend',()=>{
  assert.equal(story(null),'Small counts limit what we can show');
  assert.equal(story([5,null,8]),'Records cover 2 of 3 months');
});
test('headlines distinguish peaks, ties, zero and monotone changes',()=>{
  assert.equal(story([5,10,7]),'Aug had the highest count at 10');
  assert.equal(story([9,5,9]),'Jul and Sep tied at 9');
  assert.equal(story([0,0,0]),'All three months recorded 0');
  assert.equal(story([5,8,9]),'Counts rose each month, from 5 to 9');
  assert.equal(story([9,8,0]),'Counts fell each month, from 9 to 0');
});
