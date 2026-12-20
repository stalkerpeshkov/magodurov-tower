import { inventoryMarkup } from '../src/inventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Run,seededRandom } from '../src/game.js';
import { HEROES,REWARD_BY_ID } from '../src/data.js';
import { trials,applyTrial } from '../src/trials.js';
import { createBook } from '../src/records.js';
import { createTelemetry } from '../src/telemetry/index.js';
import { applyCode,codes } from '../src/secrets.js';

for(const id of Object.keys(HEROES))for(const trial of trials){
  test(id+' · '+trial.name,()=>{
    const run=new Run(id,seededRandom(42));
    assert.ok(applyTrial(run,trial.id));
    assert.equal(applyTrial(run,trial.id),false);
    assert.deepEqual(run.items,trial.items);
    const base=HEROES[id].stats;
    assert.equal(run.hero.attack,base.attack);
    assert.equal(run.hero.defense,base.defense+({blood:0,fire:0,poison:.5,thorns:2})[trial.id]);
    const html=inventoryMarkup(run.items,()=>'',{},id,run.trial);
    assert.doesNotMatch(html,/\+1 атаки/);
    if(trial.id==='poison')assert.equal(html.match(/\+0,25 защиты/g)?.length,2);
    if(trial.id==='thorns')assert.equal(html.match(/\+1 защиты/g)?.length,2);
    applyCode(run,codes.find(c=>c.enabled),'entered');
    assert.ok(!run.magic);
    assert.ok(run.startFloor());
    for(const item of trial.items)assert.ok(run.status.owned.has(item));
    assert.equal(run.combatHero.damageMultiplier,trial.outgoing??1);
    assert.equal(run.combatHero.damageTakenMultiplier,trial.incoming??1);
    assert.equal(run.healingMultiplier,trial.healing??1);
    assert.equal(run.combatHero.speed,HEROES[id].stats.speed*(trial.speed??1));
    run.tick(120);
    assert.equal(run.state,'reward');
    assert.ok(run.chooseReward(run.offers[0].id));
    run.cleared=49;
    run.startFloor();
    run.beginBossFight();
    run.enemy.hp=0;
    run.completeFloor();
    assert.ok(!run.pendingCode);
    assert.ok(!run.offers.some(x=>trial.items.includes(x.id)));
  });
}

test('trial records persist independently and leave standard unlocks alone',()=>{
  let value=JSON.stringify({plain:{mage:12},magic:{mage:25}});
  const storage=()=>({getItem:()=>value,setItem:(_,v)=>{value=v}});
  const book=createBook(storage),recap=book.track();
  const r=new Run('mage',Math.random,recap.observe);
  applyTrial(r,'fire');
  r.applyReward(REWARD_BY_ID['argument-fork']);
  assert.ok(r.activeSets.has('grill'));
  r.cleared=100;
  r.emit('floor_cleared');
  const saved=createBook(storage);
  assert.equal(saved.best('fire','mage'),100);
  assert.equal(saved.best('fire','archer'),0);
  assert.equal(saved.best('blood','mage'),0);
  assert.equal(saved.best('plain','mage'),12);
  assert.equal(saved.best('magic','mage'),25);
  assert.equal(saved.known.size,0);
  assert.deepEqual(recap.newAwards,[]);
});

test('trial does not enter regular telemetry and next normal run still does',()=>{
  const t=createTelemetry({version:'0.7.0',enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=new Run('mage',Math.random,t.observe);
  applyTrial(r,'blood');
  t.begin(r);r.startFloor();t.finish(r,'retreat');
  assert.equal(t.queue.entries.length,0);
  const normal=new Run('mage');
  t.begin(normal);
  assert.equal(t.queue.entries[0].event.type,'run_started');
  normal.startFloor();
  assert.equal(applyTrial(normal,'blood'),false);
});

test('Стартовые ограничения не меняют обычную добычу и награды других испытаний',()=>{
  for(const trial of trials){
    const normal=new Run('mage');
    const other=new Run('mage');
    applyTrial(other,trial.id==='fire'?'poison':'fire');
    const stat=['fire','blood'].includes(trial.id)?'attack':'defense';
    for(const run of [normal,other]){
      const before=run.hero[stat];
      for(const id of trial.items)run.applyReward(REWARD_BY_ID[id]);
      assert.equal(run.hero[stat],before+2);
    }
  }
});
