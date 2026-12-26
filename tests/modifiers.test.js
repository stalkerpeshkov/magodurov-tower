import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom} from '../src/game.js';
import {REWARD_BY_ID,FLOORS} from '../src/data.js';

function fight(floor,rng=seededRandom(32)) {
  const r=new Run('barbarian',rng);
  Object.assign(r.hero,{hp:10000,maxHp:10000,attack:128,speed:2});
  r.cleared=floor-1;
  r.startFloor();
  assert.deepEqual(r.tick(99),[]);
  assert.equal(r.time,0);
  r.beginBossFight();
  return r;
}

for (const [floor,hp,attack,defense,speed] of [[80,3840,184,24,.8],[90,5760,211,28,.9]]) {
  test('Stats, win, reset, next floor '+floor,()=>{
    const r=fight(floor);
    assert.deepEqual([r.enemy.hp,r.enemy.attack,r.enemy.defense],[hp,attack,defense]);
    assert.ok(Math.abs(r.enemy.speed-speed)<1e-9);
    r.tick(600);
    assert.equal(r.modifiers,null);
    assert.equal(r.state,'reward');
    assert.equal(r.cleared,floor);
    assert.ok(r.bossHealing>0);
    assert.equal(r.offers.length,3);
    assert.ok(r.chooseReward(r.offers.find(i=>!i.skipFloor).id));
    r.startFloor();
    assert.equal(r.floor,floor+1);
    assert.equal(r.modifiers,null);
  });
  test('Skip, death, second chance '+floor,()=>{
    const r=fight(floor);
    r.tick(6);
    r.hero.hp=1;r.nextHero=999;r.tick(3);
    assert.equal(r.state,'second-chance');
    assert.equal(r.modifiers,null);
    r.revive();
    assert.equal(r.modifiers.count??r.modifiers.buffs.length,0);
    const s=new Run('mage');
    s.cleared=floor-1;s.state='reward';s.offers=[REWARD_BY_ID['fate-scroll']];
    assert.ok(s.chooseReward('fate-scroll'));
    assert.equal(s.cleared,floor);
    assert.equal(s.modifiers,null);
    assert.equal(s.bossHealing,0);
    assert.equal(s.defeatedBosses.size,0);
  });
}
test('Todd crosses three thresholds with healing and no repeats',()=>{
  const r=fight(80,()=>.999);
  const events=[];
  r.eventDamage(r.enemy,2880,events);
  assert.equal(r.enemy.hp,1344);
  assert.equal(r.modifiers.healed,384);
  r.eventDamage(r.enemy,480,events);
  assert.deepEqual(r.modifiers.buffs,['heal','defense','speed']);
  assert.equal(r.enemy.defense,24*1.2);
  assert.ok(Math.abs(r.enemy.speed-.92)<1e-9);
  assert.equal(events.filter(e=>e.type==='edition').length,3);
});
test('Todd exact thresholds, lethal bypass and reproducibility',()=>{
  const r=fight(80,()=>0);
  for(let n=1;n<=3;n++){
    r.eventDamage(r.enemy,959,[]);
    assert.equal(r.modifiers.buffs.length,n-1);
    r.eventDamage(r.enemy,1,[]);
    assert.equal(r.modifiers.buffs.length,n);
  }
  assert.equal(r.enemy.damageMultiplier,1.15);
  const dead=fight(80);
  dead.hero.attack=9000;
  assert.ok(!dead.tick(1).some(e=>e.type==='edition'));
  assert.deepEqual(fight(80).tick(20),fight(80).tick(20));
});
test('Each phase at all speeds, big steps and simultaneous attacks',()=>{
  for(const speed of [1,1.5,2]){
    const r=fight(90);r.hero.attack=1;
    const ids=[];
    for(let i=0;i<300/speed;i++)ids.push(...r.tick(.1*speed).filter(e=>e.type==='patch').map(e=>e.id));
    assert.deepEqual(ids,['speed','damage','healing','speed','damage','healing']);
    const s=fight(90);s.hero.attack=1;
    assert.deepEqual(s.tick(30).filter(e=>e.type==='patch').map(e=>e.id),ids);
    assert.equal(s.enemy.hp,r.enemy.hp);
  }
});
test('Final speed, damage, critical multicasts, healing and boss reward',()=>{
  const r=fight(90);
  r.hero.speed=10;r.nextHero=999;r.nextEnemy=999;
  r.tick(5);
  assert.equal(r.combatHero.speed,7.5);
  r.tick(5);
  assert.equal(r.combatHero.speed,10);
  r.hero.criticalEvery=1;r.hero.criticalMultiplier=3;r.hero.secondHitScale=.5;
  const events=[];
  r.strike(true,events);r.strike(true,events,2);
  assert.deepEqual(events.map(e=>e.damage),[225,113]);
  r.tick(5);
  assert.equal(r.combatHero.damageMultiplier,1);
  r.hero.hp=1000;r.hero.lifeStealRate=.1;
  r.leech(1000,[]);
  assert.equal(r.hero.hp,1050);
  assert.equal(r.useConsumable('sturdy-flask'),3750);
  r.enemy.hp=1;r.strike(true,[]);
  assert.equal(r.bossHealing,2500);
  assert.equal(r.healingMultiplier,1);
});
test('Curses and death prevention use current healing',()=>{
  const r=fight(90);r.nextHero=r.nextEnemy=999;r.tick(15);
  r.effects.add('expired_potion','c');
  r.effects.add('subscription_necromancy','s');
  r.hero.hp=0;r.tryEventDeathSave([]);
  assert.equal(r.hero.hp,700);
  r.tick(5);
  assert.equal(r.healingMultiplier,.7);
});

test('Remaining attack progress, archer passive and speed curse',()=>{
  const r=fight(90);
  r.heroId='archer';r.enemy.heroAttackCycles=10;
  r.effects.add('magic_hangover','curse');
  r.nextHero=5.3;
  r.tick(5);
  assert.ok(Math.abs(r.nextHero-5.4)<1e-9);
  assert.ok(Math.abs(r.combatHero.speed-2*.8*1.1*.75)<1e-9);
  r.nextHero=10.4;
  r.tick(5);
  assert.ok(Math.abs(r.nextHero-10.3)<1e-9);
  assert.ok(Math.abs(r.combatHero.speed-2*.8*1.1)<1e-9);
});
test('Favorite toy and half healing only inside combat',()=>{
  const r=fight(90);r.nextHero=r.nextEnemy=999;
  r.tick(15);
  r.items.push('favorite-toy');r.hero.hp=1800;
  r.tryToy(2100,[]);
  assert.equal(r.hero.hp,3050);
  r.finishCombatStats('retreat');
  assert.equal(r.healingMultiplier,1);
});

test('Todd and the Keeper have exclusive arenas outside the random pool',()=>{
  assert.equal(fight(80).location.texture,'arena-todd');
  assert.equal(FLOORS.some(f=>['arena-todd','arena-keeper'].includes(f.texture)),false);
  assert.equal(fight(90).location.texture,'arena-keeper');
});
