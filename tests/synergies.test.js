import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../src/game.js';
import {REWARD_BY_ID} from '../src/data.js';
import {synergyHint,synergies} from '../src/synergies.js';
import {createTelemetry} from '../src/telemetry/index.js';

const fire=['bad-yogurt','kid-matches'];
const cut=['bad-yogurt','rust-grater'];
function fight(items,floor=1,observer=null){
  const r=new Run('barbarian',()=>.1,observer);
  for(const id of items)r.applyReward(REWARD_BY_ID[id]);
  r.cleared=floor-1;
  r.startFloor();
  if(r.isBoss)r.beginBossFight();
  Object.assign(r.enemy,{hp:10000,maxHp:10000,attack:1,defense:0,speed:1});
  r.hero.attack=20;
  r.nextHero=100;
  r.nextEnemy=1;
  return r;
}
function strikes(r,n){
  const events=[];
  for(let i=0;i<n;i++)r.strike(true,events);
  return events;
}
const blasts=events=>events.filter(e=>e.status==='blast');

test('blast needs previous poison, ignores blocked hits, respects combat clock and resets',()=>{
  const r=fight(fire);
  r.enemy.shield=20;
  assert.equal(blasts(strikes(r,2)).length,0);
  assert.equal(r.status.poison,1);
  assert.deepEqual(blasts(strikes(r,8)).map(e=>e.damage),[12]);
  r.tick(1.99);
  assert.equal(blasts(strikes(r,1)).length,0);
  r.tick(.01);
  assert.equal(blasts(strikes(r,1)).length,1);
  r.resetCombat();
  assert.equal(r.status.blastReady,0);
  assert.equal(r.status.poison,0);
});

test('hot sauce alone ignites poison, simultaneous sources do not double blast',()=>{
  for(const items of [[...cut,'hot-sauce'],[...cut,'hot-sauce','kid-matches']]){
    const r=fight(items);
    r.rng=()=>.9;
    strikes(r,4);
    r.rng=()=>.1;
    const hits=strikes(r,1);
    assert.equal(blasts(hits).length,1);
    assert.equal(hits.filter(x=>x.status==='blood').length,1);
    assert.equal(r.status.rate,.8);
    assert.ok(hits.find(x=>x.status==='blood').slowed);
  }
});

test('slow scales remaining time and subsequent attacks, refreshes without stacking, expires mid-cycle',()=>{
  for(const floor of [1,60]){
    const r=fight(cut,floor),rate=r.isBoss ? .9 : .8;
    r.tick(.5);
    strikes(r,5);
    const first=.5+.5/rate;
    assert.equal(r.nextEnemy,first);
    r.tick(.5);
    strikes(r,5);
    assert.equal(r.nextEnemy,first);
    assert.equal(r.status.slowUntil,4);
    r.tick(3);
    assert.equal(r.status.rate,1);
    assert.ok(Math.abs(r.nextEnemy-(4+3.5*(1-rate)))<1e-8);
    assert.equal(r.enemy.attacks,3);
    strikes(r,5);
    r.resetCombat();
    assert.equal(r.status.rate,1);
    assert.equal(r.status.slowUntil,Infinity);
  }
});

test('lethal blast counts actual damage once, without leech, bonus attacks or extra floors',()=>{
  const t=createTelemetry({version:'0.7.0',enabled:true,schedule:()=>1,cancel:()=>{}});
  t.setPreference('enabled');
  const r=fight(fire,1,t.observe);
  t.begin(r);
  r.hero.hp=80;
  r.hero.lifeStealRate=1;
  r.enemy.hp=45;
  r.hero.hitsPerAttack=2;
  r.nextHero=.1;
  const hits=r.tick(.2);
  assert.equal(blasts(hits)[0].damage,5);
  assert.equal(r.hero.hp,120);
  assert.equal(r.cleared,1);
  assert.equal(r.state,'reward');
  t.finish(r,'retreat');
  const counters=t.queue.entries.at(-1).event.counters;
  assert.equal(counters.damage_dealt,45);
  assert.equal(counters.hero_attacks,1);
  assert.equal(counters.hero_hits,2);
});

test('only newly activated synergies appear on cards',()=>{
  assert.deepEqual(synergies(['hot-sauce','bad-yogurt']),[]);
  assert.equal(synergyHint('bad-yogurt',['hot-sauce','rust-grater']),'✦ Взрыв + Замедление');
  assert.equal(synergyHint('hot-sauce',[...cut,'kid-matches']),'');
  assert.equal(synergyHint('rust-grater',fire),'✦ Замедление');
});

test('Return bonuses stack only while burning and below 35%, and stop on death',()=>{
  const r=fight(['spike-sweater','wire','odd-bandage','kid-matches','nervous-tic']);
  const hit=(hp,time)=>{
    r.hero.hp=hp;r.time=time;
    r.enemy.attack=50;r.hero.defense=0;
    r.status.fire=1;r.status.expires=3;
    const events=[];r.strike(false,events);
    return events;
  };
  const spike=events=>events.find(e=>e.status==='thorns');
  assert.equal(spike(hit(106,2)).damage,15);
  const both=spike(hit(105,2));
  assert.equal(both.damage,19);
  assert.deepEqual(both.synergies,['roast','dressing']);
  assert.equal(spike(hit(105,4)).damage,14);
  r.enemy.hp=2;
  assert.equal(hit(105,5).filter(e=>e.status).length,1);
  assert.equal(r.cleared,1);
});

test('Toxic counter needs three doses and still rolls the normal chance',()=>{
  const r=fight(['bad-yogurt','nervous-tic']);
  const counter=(poison,roll)=>{
    r.status.poison=poison;r.rng=()=>roll;
    const events=[];r.strike(false,events);
    return events.find(e=>e.status==='counter');
  };
  assert.equal(counter(2,.1).damage,15);
  assert.equal(counter(3,.2),undefined);
  const proc=counter(3,.1);
  assert.equal(proc.damage,20);
  assert.deepEqual(proc.synergies,['venom']);
  assert.equal(r.status.poison,3);
  assert.equal(synergies(['hot-sauce','rust-grater','spike-sweater']).length,1);
});
