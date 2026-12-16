import { readDaily, getSource, dates, writeJson, START, isKnownGap, assertFresh } from './lib.mjs';
import { parseArgs } from 'node:util';
const {values}=parseArgs({options:{from:{type:'string'},to:{type:'string'},refresh:{type:'boolean'},concurrency:{type:'string',default:'8'}}});
const latest=await getSource('latest');
assertFresh(latest.date,new Date().toISOString().slice(0,10));
const from=values.from??START;
const to=values.to??latest.date;
if(to>latest.date) throw Error('Requested end exceeds latest upstream date');
const existing=new Set((await readDaily()).map(r=>r.date));
const todo=dates(from,to).filter(d=>!existing.has(d)||values.refresh);
const concurrency=Number(values.concurrency);
if(!Number.isInteger(concurrency)||concurrency<1||concurrency>16) throw Error('Concurrency must be 1..16');
let failed=[];let gaps=[];let completed=0;
await Promise.all(Array.from({length:concurrency},async()=>{
  while(todo.length){
    const date=todo.shift();
    try {
      const r=date===latest.date?latest:await getSource(date);
      await writeJson('daily/'+date+'.json',r);
      completed++;
    } catch(e) {if(isKnownGap(date,e)){gaps.push(date);console.warn('Known historical gap: '+e.message);}else{failed.push(date);console.error(e.message);}}
  }
}));
console.log(JSON.stringify({completed,missing:[...failed,...gaps].sort(),knownGaps:gaps.sort(),failed:failed.sort(),latest:latest.date}));
if(failed.length) process.exitCode=1;
