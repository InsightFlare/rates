import {readDaily,writeJson,group,dates,START,SOURCE} from './lib.mjs';
import {createHash} from 'node:crypto';
const check=process.argv.includes('--check');
const records=await readDaily();
if(!records.length) throw Error('No daily data');
const last=records.at(-1);
for(const [folder,n] of [['monthly',7],['yearly',4]]) {
  for(const [period,days] of Object.entries(group(records,n))) {
    await writeJson(folder+'/'+period+'.json',{schema:1,base:'USD',source:SOURCE,period,days},check);
  }
}
const codes=[...new Set(records.flatMap(r=>Object.keys(r.rates)))].sort();
const known=new Set(records.map(r=>r.date));
const missing=dates(START,last.date).filter(d=>!known.has(d));
const revision=createHash('sha256').update(JSON.stringify(records)).digest('hex');
await writeJson('latest.json',last,check);
await writeJson('currencies.json',{schema:1,base:'USD',codes,latestCodes:Object.keys(last.rates).sort()},check);
await writeJson('manifest.json',{schema:1,base:'USD',source:SOURCE,revision,requestedStart:START,firstDate:records[0].date,lastDate:last.date,days:records.length,missingDates:missing},check);
console.log('Dataset: '+records.length+' days, '+codes.length+' currency codes, '+missing.length+' missing dates');
