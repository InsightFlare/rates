import test from 'node:test';
import assert from 'node:assert/strict';
import {dates,normalize,group,getSource,validDate} from '../scripts/lib.mjs';
const raw={date:'2024-03-06',usd:{usd:1,eur:0.9,jpy:150,gbp:0.8,cny:7.1,bad:0}};
test('UTC dates including leap day',()=>{assert.deepEqual(dates('2024-02-28','2024-03-01'),['2024-02-28','2024-02-29','2024-03-01']);assert.equal(validDate('2024-02-30'),false)});
test('normalizes rates without inventing missing values',()=>{const r=normalize(raw,raw.date);assert.equal(r.rates.USD,1);assert.equal(r.rates.BAD,undefined);assert.equal(r.rates.JPY/r.rates.EUR,150/0.9);assert.throws(()=>normalize(raw,'2024-03-07'));assert.throws(()=>normalize({...raw,usd:{usd:2}},raw.date));});
test('groups by UTC month and year',()=>{const r=normalize(raw,raw.date);assert.deepEqual(group([r],7),{'2024-03':{'2024-03-06':r.rates}})});
test('falls back on invalid primary response',async()=>{let count=0;const r=await getSource(raw.date,async()=>({ok:true,json:async()=>++count===1?{...raw,date:'2024-03-07'}:raw}));assert.equal(r.date,raw.date);assert.equal(count,2)});
test('fails closed when both endpoints fail',async()=>{await assert.rejects(getSource(raw.date,async()=>({ok:false,status:404})));});
