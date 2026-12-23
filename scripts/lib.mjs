import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
export const root = new URL('../public/v1/', import.meta.url);
export const START = '2024-03-06';
export const SOURCE = 'fawazahmed0/exchange-api';
// Historical gaps verified against both upstream mirrors; still retried every run.
export const KNOWN_GAPS = new Set(['2025-12-10','2026-12-03']);
export function isKnownGap(date,error) {
  return KNOWN_GAPS.has(date) && error?.allNotFound === true;
}
export function filterRates(record,codes) {
  return {...record,rates:Object.fromEntries(Object.entries(record.rates).filter(([code])=>codes.has(code)))};
}
export function assertFresh(date,today) {
  if(!validDate(date)||!validDate(today)||date>today||Date.parse(today)-Date.parse(date)>2*86400000) throw Error('Upstream latest data is stale or invalid: '+date);
}
export function validDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
}
export function dates(start,end) {
  if (!validDate(start) || !validDate(end) || start > end) throw Error('Invalid date range');
  const result=[];
  for(let t=Date.parse(start); t<=Date.parse(end);t+=86400000) result.push(new Date(t).toISOString().slice(0,10));
  return result;
}
export function normalize(raw, expected) {
  if (!validDate(raw?.date) || (expected !== 'latest' && raw.date !== expected) || raw.date > new Date().toISOString().slice(0,10)) throw Error('Unexpected source date');
  if (!raw.usd || raw.usd.usd !== 1) throw Error('Invalid USD base');
  const rates = {};
  for (const [code,value] of Object.entries(raw.usd).sort(([a],[b])=>a<b?-1:a>b?1:0)) {
    if (!/^[a-z0-9]{2,16}$/.test(code) || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    rates[code.toUpperCase()] = value;
  }
  for(const code of ['USD','EUR','JPY','GBP','CNY']) if(!rates[code]) throw Error('Missing required currency: '+code);
  return {schema:1,date:raw.date,base:'USD',source:SOURCE,rates};
}
export async function getSource(date, fetcher=fetch) {
  if(date!=='latest'&&!validDate(date)) throw Error('Invalid source date');
  const tail='v1/currencies/usd.min.json';
  const urls=['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@'+date+'/'+tail,'https://'+date+'.currency-api.pages.dev/'+tail];
  const errors=[];
  for(const url of urls) {
    try {
      const r=await fetcher(url,{signal:AbortSignal.timeout(12000)});
      if(!r.ok) throw Object.assign(Error('HTTP '+r.status),{status:r.status});
      return normalize(await r.json(),date);
    } catch(e) {errors.push(e);}
  }
  throw Object.assign(Error(date+': '+errors.map(e=>e.message).join('; ')),{allNotFound:errors.length===urls.length&&errors.every(e=>e.status===404)});
}
export async function readDaily() {
  const directory=new URL('daily/',root);
  await mkdir(directory,{recursive:true});
  const records=[];
  for(const name of (await readdir(directory)).sort()) {
    if (!name.endsWith('.json')) continue;
    const date=name.slice(0,-5);
    const r=JSON.parse(await readFile(new URL(name,directory),'utf8'));
    if(!validDate(date)||r.date!==date||r.schema!==1||r.source!==SOURCE||r.base!=='USD'||r.rates?.USD!==1) throw Error('Invalid daily file: '+name);
    for(const [code,value] of Object.entries(r.rates)) if(!/^[A-Z0-9]{2,16}$/.test(code)||typeof value!=='number'||!Number.isFinite(value)||value<=0) throw Error('Invalid rate: '+name);
    records.push(r);
  }
  return records;
}
export async function writeJson(path, data, check=false) {
  const url=new URL(path,root); const value=JSON.stringify(data)+'\n';
  if(check) {
    if(await readFile(url,'utf8')!==value) throw Error('Out of date: '+path);
  } else {
    await mkdir(new URL('./',url),{recursive:true});
    await writeFile(url,value);
  }
}
// One currency over all observed days. A day without an observation is left out.
export function currencyHistory(records,code) {
  return {schema:1,base:'USD',source:SOURCE,currency:code,rates:Object.fromEntries(records.filter(r=>code in r.rates).map(r=>[r.date,r.rates[code]]))};
}
export function group(records,prefix) {
  const result={};
  for(const r of records) (result[r.date.slice(0,prefix)]??={})[r.date]=r.rates;
  return result;
}
