import {readDaily,writeJson,group,dates,START,SOURCE,filterRates,currencyHistory} from './lib.mjs';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const revenueCodes=JSON.parse(await readFile(new URL('./revenue-currencies.json',import.meta.url),'utf8'));
const revenueSet=new Set(revenueCodes);
const check=process.argv.includes('--check');
const records=await readDaily();
if(!records.length) throw Error('No daily data');
const last=records.at(-1);
for(const [folder,n] of [['monthly',7],['yearly',4]]) {
  for(const [period,days] of Object.entries(group(records,n))) {
    await writeJson(folder+'/'+period+'.json',{schema:1,base:'USD',source:SOURCE,period,days},check);
  }
}
const revenueRecords=records.map(record=>filterRates(record,revenueSet));
for(const [folder,n] of [['monthly',7],['yearly',4]]) {
  for(const [period,days] of Object.entries(group(revenueRecords,n))) {
    await writeJson('revenue/'+folder+'/'+period+'.json',{schema:1,base:'USD',source:SOURCE,period,days},check);
  }
}
for(const code of revenueCodes) await writeJson('revenue/history/'+code+'.json',currencyHistory(revenueRecords,code),check);
await writeJson('revenue/latest.json',revenueRecords.at(-1),check);
await writeJson('revenue/currencies.json',{schema:1,base:'USD',codes:revenueCodes,latestCodes:Object.keys(revenueRecords.at(-1).rates).sort()},check);
const codes=[...new Set(records.flatMap(r=>Object.keys(r.rates)))].sort();
const known=new Set(records.map(r=>r.date));
const missing=dates(START,last.date).filter(d=>!known.has(d));
const revision=createHash('sha256').update(JSON.stringify(records)).digest('hex');
await writeJson('latest.json',last,check);
await writeJson('currencies.json',{schema:1,base:'USD',codes,latestCodes:Object.keys(last.rates).sort()},check);
await writeJson('manifest.json',{schema:1,base:'USD',source:SOURCE,revision,requestedStart:START,firstDate:records[0].date,lastDate:last.date,days:records.length,missingDates:missing},check);
console.log('Dataset: '+records.length+' days, '+codes.length+' currency codes, '+missing.length+' missing dates');
