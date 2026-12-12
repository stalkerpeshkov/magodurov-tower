import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';
import { createTelemetry, productionTelemetryAllowed } from '../src/telemetry/index.js';
import { EventQueue, QUEUE_KEY, ACTIVE_KEY } from '../src/telemetry/queue.js';
const id='a1111111-1111-4111-8111-111111111111';
export const memory = () => { const data=new Map(); return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}; };
export function fixture(storage=memory(), preference=true) {
  let time=Date.parse('2026-12-08T10:00:00.000Z');
  const t=createTelemetry({version:'0.1.2',enabled:true,endpoint:'https://script.google.com/macros/s/TEST/exec',storage,now:()=>time,makeId:()=>id,schedule:()=>1,cancel:()=>{}});
  if(preference)t.setPreference('enabled');
  const r=new Run('barbarian',seededRandom(42),t.observe);t.begin(r);
  return {t,r,storage,advance:n=>{time+=n;}, events:()=>t.queue.entries.map(x=>x.event)};
}
function grant(r,id){r.state='reward';r.offers=[REWARD_BY_ID[id]];return r.chooseReward(id);}

test('Telemetry: UUID is per run; only explicit consent collects; no identity or Telegram access',()=>{
  const {t,r,events}=fixture(memory(),false);assert.equal(events().length,0);
  t.setPreference('enabled');r.startFloor();r.tick(2);assert.equal(events().length,0,'Do not begin a partially observed run');
  t.begin(new Run('mage'));assert.equal(events().length,1);assert.equal(events()[0].type,'run_started');
  assert.deepEqual(events()[0].equipment,['starter-crackling-staff','starter-spellbook']);
  assert.equal(events()[0].run_id,id);assert.equal(events()[0].seq,0);
  const text=JSON.stringify(events());assert.doesNotMatch(text,/telegram|username|initData|userAgent|first_name|Борис|Пыхтин/i);
  t.setPreference('disabled');assert.equal(events().length,0);
});
test('Telemetry: production gate rejects local, test seeds, preview hosts and malformed endpoints',()=>{
  const options={production:true,endpoint:'https://script.google.com/macros/s/TEST/exec',location:{href:'https://stalkerpeshkov.github.io/magodurov-tower/'}};
  assert.ok(productionTelemetryAllowed(options));
  for(const href of ['http://localhost:5173/','http://127.0.0.1:4173/','file:///tmp/test.html','https://example.com/magodurov-tower/','https://stalkerpeshkov.github.io/another/','https://stalkerpeshkov.github.io/magodurov-tower/?seed=42','https://stalkerpeshkov.github.io/magodurov-tower/?telemetry_test=1','https://stalkerpeshkov.github.io/magodurov-tower/?no_telemetry'])assert.equal(productionTelemetryAllowed({...options,location:{href}}),false);
  assert.equal(productionTelemetryAllowed({...options,production:false}),false);
  for(const endpoint of ['', 'https://evil.test/exec','https://script.google.com/macros/s/TEST/dev','https://script.google.com/macros/s/TEST/exec?token=x'])assert.equal(productionTelemetryAllowed({...options,endpoint}),false);
});
test('Telemetry: actual HP damage, shield absorption, hit/attack distinction, evasion and vampire growth',()=>{
  const {t,r,events}=fixture();r.startFloor();r.enemy.maxHp=r.enemy.hp=1000;r.enemy.shield=8;
  r.hero.hitsPerAttack=2;r.hero.secondHitScale=.5;
  t.frame(r,1,2);r.tick(1/r.hero.speed);
  t.finish(r,'retreat');const x=events().at(-1);
  assert.equal(x.counters.hero_attacks,1);assert.equal(x.counters.hero_hits,2);assert.equal(x.counters.shield_absorbed,8);
  assert.equal(x.counters.damage_dealt,1000-r.enemy.hp);assert.equal(x.counters.damage_taken,160-r.hero.hp);
  assert.equal(x.active_ms,1000);assert.equal(x.simulation_ms,2000);
  const v=fixture();v.r.heroId='succubus';v.r.hero.lifeStealRate=.1;v.r.hero.overhealToMaxHp=true;v.r.startFloor();v.r.leech(100,[]);v.t.finish(v.r,'retreat');
  assert.equal(v.events().at(-1).counters.healing,0);assert.equal(v.events().at(-1).counters.max_hp_growth,10);
  const d=fixture();d.r.cleared=39;d.r.startFloor();d.r.enemy.incomingAttacks=4;const hp=d.r.enemy.hp;d.r.strike(true,[]);
  assert.equal(d.r.enemy.hp,hp);d.t.finish(d.r,'retreat');assert.equal(d.events().at(-1).counters.enemy_dodges,1);
});
test('Telemetry: boss kill emits one boss event and one checkpoint after 25% heal; rerenders cannot duplicate',()=>{
  const {t,r,events}=fixture();r.cleared=9;r.startFloor();r.beginBossFight();r.hero.hp=1;r.enemy.hp=1;
  r.strike(true,[]);t.observe('floor_cleared',{skipped:false},r);
  const kinds=events().map(x=>x.type);assert.deepEqual(kinds,['run_started','boss_defeated','run_checkpoint']);
  const x=events().at(-1);assert.equal(x.cleared,10);assert.equal(x.enemy_id,'boss-false-king');assert.equal(x.counters.boss_healing,40);assert.equal(x.hero.hp,41);
  // Counters and snapshots never alias future mutations.
  r.hero.hp=2;r.items.push('armor');assert.equal(x.hero.hp,41);assert.deepEqual(x.items,{});
});
test('Telemetry: skipped boss is not defeated; scroll checkpoint, rerolls and flask counts reflect mechanics',()=>{
  const {t,r,events}=fixture();r.cleared=9;grant(r,'fate-scroll');
  assert.equal(r.cleared,10);assert.equal(events().filter(x=>x.type==='boss_defeated').length,0);
  assert.equal(events().at(-1).counters.boss_skips,1);assert.equal(events().at(-1).counters.floors_skipped,1);
  assert.equal(events().at(-1).counters.boss_healing,0);
  assert.ok(r.rerollRewards());assert.ok(r.rerollRewards());assert.equal(r.rerollRewards(),false);
  r.state='ready';r.startFloor();r.hero.hp=1;assert.equal(r.useConsumable('sturdy-flask'),120);
  t.finish(r,'retreat');const x=events().at(-1);assert.equal(x.counters.rerolls,2);assert.equal(x.counters.flask_healing,120);assert.equal(x.consumables_used['sturdy-flask'],1);
});
test('Telemetry: first death is not final; revive is separate from healing; finishing is idempotent',()=>{
  const {t,r,events}=fixture();r.startFloor();r.hero.hp=1;r.enemy.attack=1000;r.strike(false,[]);
  assert.equal(r.state,'second-chance');assert.equal(events().length,1);r.revive();r.hero.hp=1;r.strike(false,[]);
  t.finish(r,'retreat');const x=events().at(-1);assert.equal(x.finish_reason,'death');assert.equal(x.counters.revives,1);assert.equal(x.counters.revive_healing,160);assert.equal(x.counters.healing,0);assert.equal(events().length,2);
});
test('Telemetry: abandonment uses last saved totals; opt-out purges queue and active snapshot',()=>{
  const f=fixture();f.r.startFloor();f.r.tick(2);f.t.save(f.r);const before=JSON.parse(f.storage.getItem(ACTIVE_KEY));
  const second=fixture(f.storage);const abandoned=second.events().find(x=>x.finish_reason==='abandoned');
  assert.ok(abandoned);assert.equal(abandoned.counters.damage_dealt,before.counters.damage_dealt);assert.equal(abandoned.duration_ms,before.duration_ms);
  second.t.setPreference('disabled');assert.equal(f.storage.getItem(ACTIVE_KEY),null);assert.equal(f.storage.getItem(QUEUE_KEY),null);
});
test('Telemetry: an observer failure cannot change RNG, damage, rewards or results',()=>{
  for(const hero of ['barbarian','mage','archer','succubus'])for(const seed of [1,42,777]){
    const a=new Run(hero,seededRandom(seed)),b=new Run(hero,seededRandom(seed),()=>{throw new Error('offline');});
    for(let floor=0;floor<25;floor++){
      for(const run of [a,b]){run.startFloor();run.beginBossFight();while(run.state==='battle')run.tick(1);if(run.state==='second-chance')run.revive();if(run.state==='reward')run.chooseReward(run.offers[0].id);}
      const plain=r=>JSON.parse(JSON.stringify(r,(key,value)=>['observer','rng'].includes(key)?undefined:value));assert.deepEqual(plain(a),plain(b));
      if(a.state==='defeat')break;
    }
  }
});
test('Telemetry queue: unconfirmed response retries same ID; ack drains; bounded TTL; denial clears in-flight work',async()=>{
  let now=1000000000, ack=false, requests=[];
  const storage=memory(),opts={storage,endpoint:'https://script.google.com/macros/s/TEST/exec',now:()=>now,allowed:()=>true,schedule:()=>1,cancel:()=>{},random:()=>.5,fetcher:async(url,options)=>{requests.push(JSON.parse(options.body));return {ok:true,type:ack?'cors':'opaque',json:async()=>({schema_version:1,status:'duplicate',event_id:'x'})};}};
  const q=new EventQueue(opts);q.add({schema_version:1,event_id:'x'});await q.flush();assert.equal(q.entries.length,1);assert.equal(q.entries[0].attempts,1);
  now+=5000;ack=true;await q.flush();assert.equal(q.entries.length,0);assert.deepEqual(requests.map(x=>x.event_id),['x','x']);
  for(let n=0;n<100;n++)q.add({schema_version:1,event_id:String(n),data:'a'.repeat(4000)});assert.ok(q.entries.length<=60);assert.ok(JSON.stringify(q.entries).length*2<=256*1024);
  now+=8*86400000;q.trim();assert.equal(q.entries.length,0);
  const denied={getItem(){throw Error();},setItem(){throw Error();},removeItem(){throw Error();}};assert.doesNotThrow(()=>fixture(denied));
  let resolve;const pending=new EventQueue({...opts,fetcher:()=>new Promise(r=>{resolve=r;})});pending.add({schema_version:1,event_id:'x'});const work=pending.flush();pending.clear();resolve({ok:true,type:'cors',json:async()=>({schema_version:1,status:'accepted',event_id:'x'})});await work;assert.equal(pending.entries.length,0);
});
test('Telemetry retries never draw from the game RNG',async()=>{
  const original=Math.random;
  try{
    Math.random=()=>{throw new Error('Game RNG consumed');};
    const q=new EventQueue({endpoint:'test',allowed:()=>true,schedule:()=>1,cancel:()=>{},fetcher:async()=>{throw Error('offline');}});
    q.add({schema_version:1,event_id:'independent-rng'});await assert.doesNotReject(q.flush());assert.equal(q.entries[0].attempts,1);
  }finally{Math.random=original;}
});

test('schema 2 offline queue reload retains the exact event ID and computed modifiers',()=>{
 const storage=memory();const t=createTelemetry({version:'0.2.0',enabled:true,storage,schedule:()=>1,cancel:()=>{}});t.setPreference('enabled');const r=new Run('barbarian',()=>0,t.observe);t.begin(r);r.cleared=r.floor=10;r.randomEvents.offer();r.randomEvents.accept(0);r.randomEvents.settle(4000);const entries=t.queue.entries.map(x=>x.event);assert.ok(entries.some(x=>x.type==='goblin_slot_finished'));const q=new EventQueue({storage,allowed:()=>true,schedule:()=>1,cancel:()=>{}});assert.deepEqual(q.entries.map(x=>x.event.event_id),entries.map(x=>x.event_id));assert.ok(Math.abs(entries.at(-1).hero.speed-r.combatHero.speed)<1e-6);assert.notEqual(entries.at(-1).hero.speed,r.hero.speed);
});
