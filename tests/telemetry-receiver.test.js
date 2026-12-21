import {REWARD_BY_ID} from '../src/data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createTelemetry } from '../src/telemetry/index.js';
import {EFFECTS} from '../src/random-events/config.js';
import {codes,applyCode,chooseStarter,discover,collection} from '../src/secrets.js';
import { Run } from '../src/game.js';

function receiver() {
  const sheets=new Map(), props=new Map([['COLLECTION_ENABLED','true'],['SHEET_ID','private-sheet-id']]);
  class Sheet {
    constructor(){this.rows=[];this.formats={};}
    getLastRow(){return this.rows.length;}
    getMaxRows(){return 100000;}getMaxColumns(){return 100;}
    setFrozenRows(){}
    getRange(row,col,height=1,width=1){const s=this;return {
      getValue:()=>s.rows[row-1]?.[col-1],
      getValues:()=>Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>s.rows[row+r-1]?.[col+c-1]??'')),
      setValues:values=>values.forEach((a,r)=>a.forEach((v,c)=>{s.rows[row+r-1]??=[];s.rows[row+r-1][col+c-1]=v;})),
      setNumberFormat:format=>{s.formats[col]=format;},
      clearContent:()=>{if(row===2)s.rows.splice(1);},
      createTextFinder:value=>({matchEntireCell(){return this;},useRegularExpression(){return this;},findNext:()=>s.rows.slice(row-1,row-1+height).some(r=>r[col-1]===value)?{}:null}),
    };}
  }
  const book={getSheetByName:name=>sheets.get(name),insertSheet:name=>{const s=new Sheet();sheets.set(name,s);return s;},getId:()=> 'private-sheet-id'};
  let lockAvailable=true;
  const context=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
    SpreadsheetApp:{openById:()=>book,getActiveSpreadsheet:()=>book,flush:()=>{}},
    LockService:{getScriptLock:()=>({tryLock:()=>lockAvailable,hasLock:()=>true,releaseLock:()=>{}})},
    Utilities:{newBlob:text=>({getBytes:()=>Buffer.from(text)})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})},
  });
  vm.runInContext(readFileSync(new URL('../telemetry/apps-script/Catalog.gs',import.meta.url),'utf8'),context);
  vm.runInContext(readFileSync(new URL('../telemetry/apps-script/Code.gs',import.meta.url),'utf8'),context);
  context.setupTelemetry();
  const post=x=>{const contents=typeof x==='string'?x:JSON.stringify(x);return context.doPost({postData:{contents,type:'text/plain;charset=UTF-8'},contentLength:Buffer.byteLength(contents)});};
  return {context,post,sheets,props,setLock:v=>{lockAvailable=v;}};
}
function events(){
  const t=createTelemetry({version:'0.1.2',enabled:true,endpoint:'',now:Date.now,makeId:()=> 'a1111111-1111-4111-8111-111111111111',schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');const r=new Run('barbarian',Math.random,t.observe);t.begin(r);r.startFloor();r.tick(1.5);t.finish(r,'retreat');return t.queue.entries.map(e=>e.event);
}
test('Apps Script: actual game snapshots validate; retry is deduped durably; projection never sums checkpoints',()=>{
  const {post,context,sheets}=receiver(),[start,end]=events();
  assert.equal(sheets.get('Events').formats[8],'@');assert.equal(sheets.get('Runs').formats[8],'@');assert.equal(sheets.get('Summary').formats[1],'@');
  assert.equal(post(start).status,'accepted');assert.equal(post(start).status,'duplicate');assert.equal(post(end).status,'accepted');
  // Same logical finish with a different sequence cannot create another event.
  if (end.seq < Math.floor(end.cleared/10)*2+1) assert.equal(post({...end,seq:end.seq+1}).status,'duplicate');
  assert.equal(sheets.get('Events').rows.length,3);context.refreshRuns();
  assert.equal(sheets.get('Runs').rows.length,2);assert.equal(sheets.get('Runs').rows[1][0],end.event_id);
  assert.equal(sheets.get('Summary').rows[1][2],1);assert.equal(sheets.get('Summary').rows[1][7],end.counters.damage_dealt);
  context.refreshRuns();assert.equal(sheets.get('Runs').rows.length,2);
});
test('Apps Script: all four heroes and real combat events follow the same strict contract',()=>{
  const {context}=receiver();
  for(const hero of ['barbarian','mage','archer','succubus']){
    const t=createTelemetry({version:'0.1.2',enabled:true,endpoint:'',schedule:()=>1,cancel:()=>{}});t.setPreference('enabled');
    const r=new Run(hero,()=>.01,t.observe);t.begin(r);r.startFloor();
    while(r.state==='battle')r.tick(.1);
    if(r.state==='second-chance'){r.revive();while(r.state==='battle')r.tick(.1);}
    if(r.state==='second-chance')r.declineRevive();
    t.finish(r,'retreat');
    for(const entry of t.queue.entries)assert.doesNotThrow(()=>context.validate_(JSON.parse(JSON.stringify(entry.event)),Date.now()));
  }
});
test('Apps Script: out-of-order events cannot replace latest cumulative run snapshot',()=>{
  const {post,context,sheets}=receiver(),[start,end]=events();post(end);post(start);context.refreshRuns();assert.equal(sheets.get('Runs').rows[1][0],end.event_id);
});
test('Apps Script: rejects unknown keys/PII, IDs, NaN, overflow, invalid events, excessive payloads and formula injection',()=>{
  const {post,context}=receiver(),[start]=events();
  const invalid=[{...start,telegram_id:123},{...start,hero_id:'=IMPORTXML("evil")'},{...start,items:{'__proto__':10,unknown:1}},{...start,game_version:'0.0.0'},{...start,event_id:'different'},{...start,seq:-1},{...start,type:'boss_defeated'}, {...start,duration_ms:Infinity},{...start,hero:{...start.hero,hp:1e15}}, {...start,enemies:{unknown:{}}},{...start,counters:{...start.counters,healing:100}}, {...start,occurred_at:'bad'}, {...start,finish_reason:'=1+1'}];
  for(const payload of invalid)assert.equal(post(payload).status,'rejected',JSON.stringify(payload));
  assert.equal(post('x'.repeat(24577)).status,'rejected');
  for(const input of ['=1+1',' +SUM(A1)','-1+2','@cmd','\t=HYPERLINK("evil")'])assert.equal(context.safeCell_(input),"'"+input);
  assert.equal(context.safeCell_(123),123);
});
test('Apps Script: lock contention, daily/minute budgets and kill switch fail closed',()=>{
  const {post,props,setLock,context}=receiver(),[start]=events();
  setLock(false);assert.equal(post(start).status,'retry');setLock(true);
  props.set('INGEST_BUDGET',JSON.stringify({day:new Date().toISOString().slice(0,10),daily:2000,minute:Math.floor(Date.now()/60000),count:0}));assert.equal(post(start).status,'limited');
  props.set('INGEST_BUDGET',JSON.stringify({day:new Date().toISOString().slice(0,10),daily:10,minute:Math.floor(Date.now()/60000),count:60}));assert.equal(post(start).status,'limited');
  context.disableCollection();assert.equal(post(start).status,'disabled');
});

test('Apps Script: new enemy IDs, 0.1.3 and reactive combat snapshots validate without schema changes',async()=>{
  const {ENEMIES,enemiesForFloor}=await import('../src/data.js');
  const {context}=receiver();
  for(const template of ENEMIES.filter(x=>x.ability)){
    const t=createTelemetry({version:'0.1.3',enabled:true,endpoint:'',schedule:()=>1,cancel:()=>{}});t.setPreference('enabled');
    const pool=enemiesForFloor(template.minFloor),offset=pool.slice(0,pool.indexOf(template)).reduce((a,x)=>a+(x.weight??1),0),total=pool.reduce((a,x)=>a+(x.weight??1),0);
    const r=new Run('succubus',()=> (offset+(template.weight??1)/2)/total,t.observe);t.begin(r);
    r.cleared=template.minFloor-1;r.startFloor();r.hero.hp=r.hero.maxHp=100000;r.hero.attack=100000;
    while(r.state==='battle')r.tick(1);t.finish(r,'retreat');
    for(const entry of t.queue.entries)assert.doesNotThrow(()=>context.validate_(JSON.parse(JSON.stringify(entry.event)),Date.now()));
  }
});

test('Apps Script: setup appends missing catalog IDs and preserves historical rows without duplicates',()=>{
  const {context,sheets}=receiver(),catalog=sheets.get('Catalog'),count=catalog.rows.length;
  context.setupTelemetry();assert.equal(catalog.rows.length,count);
  const index=catalog.rows.findIndex(row=>row[0]==='enemies'&&row[1]==='goblin-padla');assert.ok(index>0);
  catalog.rows.splice(index,1);catalog.rows.push(['enemies','historical-enemy-id']);
  context.setupTelemetry();assert.equal(catalog.rows.length,count+1);
  assert.equal(catalog.rows.filter(row=>row[1]==='goblin-padla').length,1);
  assert.equal(catalog.rows.filter(row=>row[1]==='historical-enemy-id').length,1);
  context.setupTelemetry();assert.equal(catalog.rows.length,count+1);
});


test('Apps Script schema 2: real slot lifecycle, effects and finish round-trip through the existing 45 columns',()=>{
 const {post,context,sheets}=receiver();const telemetry=createTelemetry({version:'0.2.0',enabled:true,endpoint:'',schedule:()=>1,cancel:()=>{}});telemetry.setPreference('enabled');const run=new Run('succubus',Math.random,telemetry.observe);telemetry.begin(run);run.cleared=run.floor=10;run.state='ready';let n=0;run.randomEvents.rng=()=>[0,.1,.1][n++]??.2;assert.ok(run.randomEvents.offer());assert.ok(run.randomEvents.accept(1000));assert.ok(run.randomEvents.settle(5000));for(let i=0;i<3;i++)run.effects.advance('battles');telemetry.finish(run,'retreat');
 const events=telemetry.queue.entries.map(e=>JSON.parse(JSON.stringify(e.event)));assert.ok(events.some(e=>e.type==='random_event_effect_applied'));assert.ok(events.some(e=>e.type==='random_event_effect_expired'));assert.ok(events.some(e=>e.type==='goblin_slot_finished'));for(const event of events){assert.equal(post(event).status,'accepted',event.type);assert.equal(post(event).status,'duplicate',event.type);}assert.equal(sheets.get('Events').rows.length,events.length+1);assert.equal(sheets.get('Events').rows[0].length,45);context.refreshRuns();assert.equal(sheets.get('Runs').rows.length,2);assert.equal(sheets.get('Runs').rows[1][3],'run_finished');assert.equal(sheets.get('Summary').rows[1][2],1);
 const example=events.find(e=>e.type==='goblin_slot_finished');for(const bad of [{...example,random_event:{...example.random_event,instanceId:'=IMPORTXML()'}},{...example,random_event:{...example.random_event,category:'unknown'}},{...example,effects:Array(40).fill({})},{...example,random_event:{...example.random_event,extra:'not allowed'}}])assert.equal(post(bad).status,'rejected');
});

test('schema 2 respects disabled production collection',()=>{const telemetry=createTelemetry({version:'0.2.0',enabled:false,endpoint:'',schedule:()=>1,cancel:()=>{}});telemetry.setPreference('enabled');const run=new Run('barbarian',Math.random,telemetry.observe);telemetry.begin(run);run.cleared=run.floor=10;run.randomEvents.rng=()=>0;run.randomEvents.offer();run.randomEvents.skip();telemetry.finish(run,'retreat');assert.equal(telemetry.queue.entries.length,0);});

test('schema 2 accepts every actual effect, instant item and jackpot selection',()=>{
 for(const id of [...EFFECTS.map(e=>e.id),'jackpot']){
  const {post}=receiver();const t=createTelemetry({version:'0.2.0',enabled:true,schedule:()=>1,cancel:()=>{}});t.setPreference('enabled');const r=new Run('succubus',()=>.1,t.observe);t.begin(r);r.cleared=r.floor=10;r.hero.criticalEvery=3;r.hero.criticalMultiplier=3;r.hero.hp=50;
  r.randomEvents.rng=()=>0;r.randomEvents.offer();const def=EFFECTS.find(e=>e.id===id);const result={category:def?.category??'jackpot',effectId:id};if(id==='goblin_generosity')result.itemId=r.eventItemPool('rare')[0].id;if(id==='jackpot')result.itemIds=r.eventItemPool('legendary').slice(0,3).map(e=>e.id);r.randomEvents.current.result=result;r.applyEventResult(result,r.randomEvents.current.instanceId);if(id==='jackpot')r.chooseReward(r.offers[0].id);t.finish(r,'retreat');for(const x of t.queue.entries)assert.equal(post(JSON.parse(JSON.stringify(x.event))).status,'accepted',id+': '+x.event.type);
 }
});

test('0.2.1: агрегаты Вайтрана и реликвия проходят проверку приёмника',()=>{
  const {post}=receiver();
  const t=createTelemetry({version:'0.2.1',enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=new Run('mage',()=>0,t.observe);t.begin(r);
  r.cleared=49;Object.assign(r.hero,{attack:300,speed:4});
  r.startFloor();r.beginBossFight();r.tick(2);
  assert.ok(r.chooseReward('third-gen-relic'));t.finish(r,'retreat');
  const events=t.queue.entries.map(x=>structuredClone(x.event));
  const a=events.at(-1).enemies['boss-vaitran'].attempts[0];
  assert.equal(a.delay_ms,600);assert.equal(a.result,'win');
  for(const e of events)assert.equal(post(e).status,'accepted',e.type);
  a.delay_ms=900;assert.equal(post(events.at(-1)).status,'rejected');
});

test('Duo and sixth star: aggregate stats, receiver validation',()=>{
  const {post}=receiver();
  const t=createTelemetry({version:'0.4.7',enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=new Run('mage',()=>0,t.observe);t.begin(r);
  r.cleared=69;Object.assign(r.hero,{attack:100,speed:1,hp:6000,maxHp:6000});
  r.startFloor();r.beginBossFight();r.tick(40);
  assert.ok(r.chooseReward('sixth_star'));
  r.startFloor();r.tick(60);t.finish(r,'retreat');
  const events=t.queue.entries.map(x=>structuredClone(x.event));
  const last=events.at(-1),a=last.enemies['boss-vice-city-duo'].attempts[0];
  assert.equal(a.wanted,5);assert.equal(a.result,'win');
  assert.equal(last.items.sixth_star,1);
  assert.ok(last.enemies[r.enemyId].last_star.bonus>0);
  for(const e of events)assert.equal(post(e).status,'accepted',e.type);
  a.wanted=6;assert.equal(post(last).status,'rejected');
});

for(const floor of [80,90]) test('Modifier aggregates validated '+floor,()=>{
  const {post}=receiver();
  const t=createTelemetry({version:'0.4.7',enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=new Run('mage',()=>0,t.observe);t.begin(r);
  r.cleared=floor-1;Object.assign(r.hero,{attack:100,speed:1,hp:20000,maxHp:20000});
  r.startFloor();r.beginBossFight();r.tick(100);
  const events=t.queue.entries.map(x=>structuredClone(x.event));
  const last=events.at(-1),a=last.enemies[r.enemyId].attempts[0];
  assert.equal(a.result,'win');
  for(const e of events)assert.equal(post(e).status,'accepted',e.type);
  if(floor===80)a.buffs[0]='bad';else a.patch_ms.speed++;
  assert.equal(post(last).status,'rejected');
});


function codedSession(consent=true,version='0.5.0') {
  const t=createTelemetry({version,enabled:true});
  if(consent)t.setPreference('enabled');
  return {t,r:new Run('mage',()=>0,t.observe),all:()=>t.queue.entries.map(e=>e.event)};
}
test('0.5.0: separate projections, consumed activation, real boss discovery, strict metadata',()=>{
  const {post,sheets,context}=receiver();
  const {t,r,all}=codedSession();
  const code=codes[4];
  t.activateCode(code,'entered');applyCode(r,code,'entered');t.begin(r);
  for(let i=0;i<7;i++)r.emit('rerolled');
  t.finish(r,'retreat');
  assert.deepEqual(all().map(x=>x.type),['run_started','secret_code_activated','run_finished']);
  assert.ok(!JSON.stringify(all()).includes(code.text));
  for(const e of all())assert.equal(post(e).status,'accepted',e.type);
  const start=all()[0];
  for(const bad of [{cheat_code_id:code.text},{cheat_code_active:false},{cheat_code_rarity:4},{run_mode:'normal'},{schema_version:1},{cheat_code_source:'free text'},{raw:code.text}])
    assert.equal(post({...start,...bad}).status,'rejected');
  const normal=codedSession(),run=normal.r;
  normal.t.begin(run);run.cleared=49;
  Object.assign(run.hero,{attack:5000,hp:10000,maxHp:10000});
  run.startFloor();run.beginBossFight();run.tick(10);
  run.chooseReward(run.offers[0].id);
  discover(run,collection(()=>null),code);
  normal.t.finish(run,'retreat');
  const discovery=normal.all().find(x=>x.type==='secret_code_discovered');
  assert.deepEqual(discovery.discovery,{floor:50,id:code.id,rank:code.rank,fresh:true});
  for(const e of normal.all())assert.equal(post(e).status,'accepted',e.type);
  assert.equal(post({...discovery,discovery:{...discovery.discovery,floor:49}}).status,'rejected');
  context.refreshRuns();
  for(const [prefix,events] of [['',normal.all()],['Cheat',all()]]){
    const rows=sheets.get(prefix+'Runs').rows;
    assert.equal(rows.length,2);assert.equal(rows[1][1],events[0].run_id);
    assert.equal(sheets.get(prefix+'Summary').rows[1][2],1);
  }
});
test('0.5.0: consent gates code collection; no replay after revocation',()=>{
  const {t,r,all}=codedSession(false);
  t.activateCode(codes[0],'found');applyCode(r,codes[0],'found');t.begin(r);
  assert.equal(all().length,0);
  t.setPreference('enabled');t.activateCode(codes[0],'found');
  t.setPreference('disabled');t.setPreference('enabled');t.begin(r);
  assert.deepEqual(all().map(x=>x.type),['run_started']);
});

for(const version of ['0.5.0','0.5.1','0.5.2','0.6.0','0.7.0','0.7.1'])test(version+': every spell produces valid start and finish including chosen items',()=>{
  const {context}=receiver();
  for(const code of codes) {
    const {t,r,all}=codedSession(true,version);
    t.activateCode(code,'found');
    applyCode(r,code,'found');
    if(r.state==='starter')assert.equal(chooseStarter(r,r.offers[0].id),true);
    t.begin(r);
    const start=all()[0];
    assert.equal(start.cheat_code_id,code.id);
    assert.deepEqual(start.items,Object.fromEntries([...new Set(r.items)].map(id=>[id,r.items.filter(x=>x===id).length])));
    r.startFloor();r.tick(1);t.finish(r,'retreat');
    assert.equal(all().at(-1).type,'run_finished');
    for(const e of all())context.validate_(e,Date.now());
  }
});

test('new encounters round-trip and reject mismatched instance IDs',()=>{
 for(const n of [0,.26,.51,.9]){
  const {post}=receiver();
  const t=createTelemetry({version:'0.7.0',enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=new Run('barbarian',()=>0,t.observe);
  t.begin(r);
  r.cleared=r.floor=17;
  r.applyReward(REWARD_BY_ID.axe);
  const rolls=[.08,n];
  r.randomEvents.rng=()=>rolls.shift()??0;
  assert.ok(r.randomEvents.offer());
  assert.ok(r.randomEvents.choose(0));
  const events=t.queue.entries.map(x=>structuredClone(x.event)).filter(x=>x.random_event);
  assert.equal(events.length,3);
  for(const event of events){
    assert.equal(post(event).status,'accepted',event.type);
    event.random_event.instanceId='wrong-1-17';
    assert.equal(post(event).status,'rejected');
  }
 }
});

for(const version of ['0.7.0','0.7.1'])test(version+': build damage stays inside total damage, snapshots and receiver',()=>{
  const {post}=receiver();
  const t=createTelemetry({version,enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=new Run('mage',()=>.1,t.observe);
  t.begin(r);r.startFloor();
  for(const id of ['spike-sweater','kid-matches','bad-yogurt','nervous-tic'])r.applyReward(REWARD_BY_ID[id]);
  r.status.owned=new Set(r.items);
  r.status.poison=3;r.status.fire=1;r.status.expires=3;
  r.enemy.attack=30;
  r.strike(false,[]);
  t.finish(r,'retreat');
  const events=t.queue.entries.map(e=>structuredClone(e.event));
  const end=events.at(-1),stats=end.build_stats;
  assert.deepEqual(events[0].build_stats,{});
  assert.equal(stats.roast_procs,1);
  assert.equal(stats.venom_procs,1);
  assert.equal(stats.thorns+stats.counter,end.counters.damage_dealt);
  assert.equal(end.counters.hero_attacks,0);
  for(const invalid of [{counter:-1},{bad:1},{thorns:1e9},{venom_procs:1},{fire:'=1+2'}])
    assert.equal(post({...end,build_stats:invalid}).status,'rejected');
  assert.equal(post(end).status,'accepted');
});
