// Local only. node scripts/balance-070.mjs [seeds per cell] [floor cap]
import {Run,seededRandom} from '../src/game.js';
import {HEROES} from '../src/data.js';
import {trials,applyTrial} from '../src/trials.js';
import {synergies} from '../src/synergies.js';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import assert from 'node:assert/strict';

const n=Number(process.argv[2]??100), cap=Number(process.argv[3]??150);
const variant=process.argv[4]??'base';
assert.ok(['base','noBonus','oneBonus','halfBonus','shield'].includes(variant));
const profiles={
  mixed:['laser-designator','strange-device','counts-gift','offensive-shield','bowel-curse','folya-blessing','archmage-boots','titan-axe','pretenders-relic','safety-textbook','favorite-toy','vidocq-mask','paladin-shield','elven-bread','second-heart','boots','axe','armor','heart','confidence-pot','argument-fork','hustle-socks'],
  effects:['bad-yogurt','rust-grater','kid-matches','hot-sauce','surgeon','fuel-can','culture','blood-type','toxic-cloud','reverse-extinguisher','spike-sweater','wire','nervous-tic','odd-bandage','last-argument']
};
function pick(r,policy,random){
  const hp=r.hero.hp/r.hero.maxHp;
  const priority=[...(hp<.45?['elven-bread','second-heart','feast','potion','suspicious-broth']:[]),
    ...(!r.consumables['sturdy-flask']?['sturdy-flask']:[]),
    ...(policy==='effects'?profiles.effects:[]),...profiles.mixed];
  if(policy!=='random'){
    for(const id of priority)if(r.offers.some(o=>o.id===id))return id;
  }
  return r.offers[Math.floor(random()*r.offers.length)].id;
}
function simulate([hero,mode,policy]){
  const floors=[],death={},damage={},seen={},picked={},sets={},pairs={},evolutions={};
  const count=(obj,k,v=1)=>obj[k]=(obj[k]??0)+v;
  const early={choices:0,low:0,heal:0,lowHeal:0,lowEmpty:0,lowEmptyHeal:0,at20:0,weak20:0}, late={};
  let slowed=0,attempts=0,revives=0,flasks=0;
  for(let seed=1;seed<=n;seed++){
    const r=new Run(hero,seededRandom(seed)), random=seededRandom(seed+123456);
    if(mode!=='normal'){
      assert.ok(applyTrial(r,mode));
      if(['noBonus','oneBonus','halfBonus'].includes(variant)){
        const stat=['blood','fire'].includes(mode)?'attack':'defense';
        r.hero[stat]=HEROES[hero].stats[stat]+({oneBonus:1,halfBonus:.5,noBonus:0})[variant];
      }
    }
    while(r.cleared<cap && r.state!=='defeat'){
      const retry=r.state==='second-chance';
      if(r.state==='ready')r.startFloor();
      if(r.state==='second-chance'){assert.ok(r.revive());revives++;}
      if(r.state==='boss-intro')r.beginBossFight();
      if(r.state==='battle'){
        attempts++;
        if(r.floor===20 && !retry){early.at20++;if(r.hero.hp<.45*r.hero.maxHp)early.weak20++;}
        const bucket=r.isBoss?'boss':'enemy';
        const band=r.floor<=100?'51-100':r.floor<=150?'101-150':'151+';
        const stats=late[bucket+band]??={n:0,time:0,attacks:0,noAttack:0,lost:0};
        let lost=0;
        while(r.state==='battle'){
          assert.ok(r.time<600);
          if(r.hero.hp<=r.combatHero.maxHp*.32 && r.useConsumable('sturdy-flask'))flasks++;
          const before=r.enemy.attacks;
          const events=r.tick(.25);
          if(variant==='shield' && r.floor===20 && before!==r.enemy.attacks && r.enemy.attacks%3===0 && r.enemy.shield)
            r.enemy.shield=Math.min(r.enemy.shield,Math.ceil(.07*r.enemy.maxHp));
          for(const e of events){
            if(e.type==='hit'&&e.from==='hero')count(damage,e.status??'direct',e.damage);
            if(e.type==='hit' && e.from==='enemy')lost+=e.damage;
            if(e.slowed)slowed++;
          }
        }
        if(r.floor>50){
          stats.n++;stats.time+=r.time;stats.attacks+=r.enemy.attacks;
          stats.noAttack+=Number(r.enemy.attacks===0);
          stats.lost+=lost/r.combatHero.maxHp;
        }
        continue;
      }
      assert.equal(r.state,'reward');
      if(policy!=='random' && r.availableRerolls && (r.cleared%10===0 || r.hero.hp/r.hero.maxHp<.35)
        && !r.offers.some(x=>['counts-gift','laser-designator','offensive-shield','strange-device','folya-blessing','elven-bread','second-heart','archmage-boots','titan-axe','bowel-curse'].includes(x.id)
        || (r.hero.hp/r.hero.maxHp<.45 && ['potion','feast','suspicious-broth'].includes(x.id))))r.rerollRewards();
      if(r.cleared>=11 && r.cleared<=19){
        const heal=Number(r.offers.some(i=>['feast','suspicious-broth','potion','elven-bread','second-heart'].includes(i.id)));
        early.choices++;early.heal+=heal;
        if(r.hero.hp<r.hero.maxHp*.45){
          early.low++;early.lowHeal+=heal;
          if(!r.consumables['sturdy-flask']){early.lowEmpty++;early.lowEmptyHeal+=heal;}
        }
      }
      for(const id of new Set(r.offers.map(x=>x.id)))count(seen,id);
      const id=pick(r,policy,random);
      count(picked,id);
      assert.ok(r.chooseReward(id));
      if(r.state==='ready'&&r.randomEvents.offer())assert.ok(r.randomEvents.skip());
    }
    floors.push(r.cleared);
    if(r.state==='defeat')count(death,r.floor);
    for(const s of r.activeSets)count(sets,s);
    for(const s of synergies(r.items))count(pairs,s.name);
    for(const s of r.evolved)count(evolutions,s);
  }
  return {early,late,hero,mode,policy,floors,death,damage,seen,picked,sets,pairs,evolutions,slowed,attempts,revives,flasks};
}
if(isMainThread){
  assert.ok(Number.isInteger(n)&&n>0&&Number.isInteger(cap)&&cap>0);
  const jobs=[];
  for(const hero of Object.keys(HEROES)){
    for(const mode of ['normal',...trials.map(t=>t.id)])jobs.push([hero,mode,'mixed']);
    for(const policy of ['effects','random'])jobs.push([hero,'normal',policy]);
  }
  if(variant!=='base')for(let i=jobs.length-1;i>=0;i--){
    if(variant==='halfBonus' ? jobs[i][1]!=='poison' : variant==='shield' ? jobs[i][1]!=='normal' : jobs[i][1]==='normal')jobs.splice(i,1);
  }
  const chunks=Array.from({length:4},(_,i)=>jobs.filter((_,j)=>j%4===i));
  const results=await Promise.all(chunks.map(workerData=>new Promise((resolve,reject)=>{
    new Worker(new URL(import.meta.url),{workerData,argv:[String(n),String(cap),variant]}).once('message',resolve).once('error',reject);
  })));
  assert.ok(results.flat().every(r=>r.floors.length===n));
  console.log(JSON.stringify({n,cap,variant,rows:results.flat()},null,2));
}else parentPort.postMessage(workerData.map(simulate));
