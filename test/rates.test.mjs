import test from 'node:test';
import assert from 'node:assert/strict';
import {dates,normalize,group,getSource,validDate,filterRates,isKnownGap,assertFresh,currencyHistory} from '../scripts/lib.mjs';
const raw={date:'2024-03-06',usd:{usd:1,eur:0.9,jpy:150,gbp:0.8,cny:7.1,bad:0}};
test('UTC dates including leap day',()=>{assert.deepEqual(dates('2024-02-28','2024-03-01'),['2024-02-28','2024-02-29','2024-03-01']);assert.equal(validDate('2024-02-30'),false)});
test('normalizes rates without inventing missing values',()=>{const r=normalize(raw,raw.date);assert.equal(r.rates.USD,1);assert.equal(r.rates.BAD,undefined);assert.equal(r.rates.JPY/r.rates.EUR,150/0.9);assert.throws(()=>normalize(raw,'2024-03-07'));assert.throws(()=>normalize({...raw,usd:{usd:2}},raw.date));});
test('groups by UTC month and year',()=>{const r=normalize(raw,raw.date);assert.deepEqual(group([r],7),{'2024-03':{'2024-03-06':r.rates}})});
test('falls back on invalid primary response',async()=>{let count=0;const r=await getSource(raw.date,async()=>({ok:true,json:async()=>++count===1?{...raw,date:'2024-03-07'}:raw}));assert.equal(r.date,raw.date);assert.equal(count,2)});
test('fails closed when both endpoints fail',async()=>{await assert.rejects(getSource(raw.date,async()=>({ok:false,status:404})));});

test('revenue subset preserves exact rates and missing values',()=>{const r=normalize({...raw,usd:{...raw.usd,btc:0.01}},raw.date);assert.deepEqual(filterRates(r,new Set(['USD','EUR','CAD'])).rates,{EUR:0.9,USD:1});});
test('currency history keeps exact rates and leaves out days without one',()=>{const day=(date,rates)=>({date,rates});const h=currencyHistory([day('2024-03-06',{USD:1,EUR:0.9}),day('2024-03-07',{USD:1}),day('2024-03-08',{USD:1,EUR:0.91})],'EUR');assert.equal(h.currency,'EUR');assert.deepEqual(h.rates,{'2024-03-06':0.9,'2024-03-08':0.91});assert.deepEqual(currencyHistory([day('2024-03-06',{USD:1})],'XCG').rates,{});});
test('known historical gaps are tolerated only for two 404 responses',async()=>{for(const [statuses,known] of [[[404,404],true],[[503,404],false]]){let i=0;await assert.rejects(getSource('2025-12-10',async()=>({ok:false,status:statuses[i++]})),e=>isKnownGap('2025-12-10',e)===known&&!isKnownGap('2025-12-11',e));}});
test('latest freshness rejects dates older than two UTC days',()=>{assert.doesNotThrow(()=>assertFresh('2026-12-14','2026-12-16'));assert.throws(()=>assertFresh('2026-12-13','2026-12-16'));assert.throws(()=>assertFresh('2026-12-17','2026-12-16'));});
