import {writeFile,mkdir} from 'node:fs/promises';
import {Run,seededRandom} from '../src/game.js';
import {rollSlot,applicable} from '../src/random-events/engine.js';
import {CATEGORIES,EFFECTS} from '../src/random-events/config.js';
const run=new Run('succubus');run.cleared=100;run.hero.criticalEvery=3;const rng=seededRandom(20261209),n=100000,counts={},effects={},pairs={};let previous;
for(let i=0;i<n;i++){const r=rollSlot(run,rng);counts[r.category]=(counts[r.category]??0)+1;effects[r.effectId]=(effects[r.effectId]??0)+1;if(previous){const key=previous+':'+r.category;pairs[key]=(pairs[key]??0)+1;}previous=r.category;}
const categories=CATEGORIES.map(c=>{const p=c.weight/100;return {id:c.id,expectedPercent:c.weight,count:counts[c.id],actualPercent:counts[c.id]/n*100,z:(counts[c.id]-n*p)/Math.sqrt(n*p*(1-p))};});
const report={seed:20261209,draws:n,categories,effects,pairs,eligibleEffects:EFFECTS.filter(e=>applicable(e,run)).map(e=>e.id),cursePercent:categories.filter(c=>c.id.includes('curse')).reduce((sum,c)=>sum+c.actualPercent,0),passed:categories.every(c=>Math.abs(c.z)<5)};await mkdir('work/goblin-slot',{recursive:true});await writeFile('work/goblin-slot/simulation.json',JSON.stringify(report,null,2));if(!report.passed)throw Error('Distribution mismatch');console.log(JSON.stringify({draws:n,categories,cursePercent:report.cursePercent,passed:report.passed},null,2));
