// Fixed horizon to separate encounter availability from survival bias. No telemetry.
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { HEROES } from '../src/data.js';
import { sets } from '../src/sets.js';
import { tradeNotes } from '../src/random-events/deal-ui.js';

const totals = {}, heroes = Object.keys(HEROES);
const seeds = 100;
let warnings = 0, instantEvolution = 0, synergy = 0, debt = 0, paid = 0;
for(const hero of heroes) for(let seed=1;seed<=seeds;seed++){
  const rng=seededRandom(seed), run=new Run(hero,rng);
  const pick=xs=>xs[Math.floor(rng()*xs.length)];
  while(run.cleared<100){
    assert.equal(run.state,'ready');
    run.startFloor();
    if(run.isBoss) run.beginBossFight();
    run.enemy.hp=0;
    run.completeFloor();
    if(run.state==='ready'){
      assert.ok(!run.isBoss);
      paid++;
      continue;
    }
    assert.equal(run.offers.length,3);
    assert.ok(!run.offers.some(x=>run.banned.has(x.id)));
    assert.ok(run.chooseReward(pick(run.offers.filter(x=>!x.skipFloor)).id));
    if(run.cleared===100 || !run.randomEvents.offer())continue;
    const m=run.randomEvents,e=m.current;
    totals[e.id]=(totals[e.id]??0)+1;
    if(!e.choices){m.skip();continue;}
    const notes=e.choices.flatMap(id=>tradeNotes(run,e,id));
    if(notes.some(n=>n.includes('потеря')||n.includes('пропадёт')))warnings++;
    if(notes.some(n=>n.includes('Успех')))instantEvolution++;
    if(e.reward && sets.some(s=>s.items.includes(e.reward)&&s.items.some(x=>x!==e.reward&&run.items.includes(x))))synergy++;
    if(e.id==='loan') debt+=3;
    assert.ok(m.choose(pick(e.choices.map((_,i)=>i))));
    assert.ok(m.continue());
    assert.ok(!run.activeLink || run.hasLink(run.activeLink));
    for(const s of sets)if(run.activeSets.has(s.id))assert.ok(s.items.every(id=>run.items.includes(id)));
  }
  debt-=run.loanDebt;
}
assert.equal(debt,paid);
console.log({runs:seeds*heroes.length,totals,warnings,instantEvolution,synergy,paid});
