import test from 'node:test';
import assert from 'node:assert/strict';
import {scenes} from '../web/journey.mjs';
const cfg={period:'2026 Q3',compare:true};
const base={key:'baptism',values:[70,81,92],total:243,priorTotal:144,partial:false};
test('one symbol per event only when the monthly series is entirely visible and small enough',()=>{
 for(const delta of [{values:null},{values:[null,81,92],partial:true},{total:451},{total:0}]){
   assert.equal(scenes({...base,...delta},cfg).unit,false);
 }
 assert.equal(scenes(base,cfg).unit,true);
});
test('comparison is optional and never shown with suppressed, missing or unapproved figures',()=>{
 for(const delta of [{values:null},{values:[null,81,92],partial:true},{priorTotal:null}]){
   assert.equal(scenes({...base,...delta},cfg).steps.includes('Compare'),false);
 }
 assert.equal(scenes(base,{...cfg,compare:false}).compare,false);
 assert.equal(scenes(base,cfg).compare,true);
});
