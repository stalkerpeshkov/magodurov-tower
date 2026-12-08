import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createTelemetry } from '../src/telemetry/index.js';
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
