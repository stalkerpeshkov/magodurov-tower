import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom} from '../src/game.js';
import {bossForFloor} from '../src/data.js';

function fight(speed=2) {
  const r=new Run('archer',seededRandom(10));
  r.cleared=49;
  Object.assign(r.hero,{speed,hp:5000,maxHp:5000});
  r.startFloor();
  r.beginBossFight();
  return r;
}
test('Вайтран только на 50, таймер работает в игровом времени',()=>{
  const r=fight(), e=r.enemy;
  assert.deepEqual([e.maxHp,e.attack,e.defense,+e.speed.toFixed(6)],[1176,82,16,.8652]);
  for(let f=10;f<=7000;f+=10) assert.equal(bossForFloor(f).id==='boss-vaitran',f===50);
  Object.assign(r.hero,{hitsPerAttack:2,criticalEvery:3,criticalMultiplier:3,lifeStealRate:.1});
  r.effects.add('mirror_armor','test');
  r.tick(1); assert.equal(r.nextHero,1.5);
  assert.equal(r.tick(.5).filter(x=>x.type==='console-delay').length,1);
  assert.equal(r.nextHero,2.6); assert.equal(e.incomingAttacks,6);
  r.tick(1.09);assert.equal(e.heroAttackCycles,3);
  r.tick(.02);assert.equal(e.heroAttackCycles,4);
  for(const rate of [1,1.5,2]) {
    const a=fight();
    for(let i=0;i<120/rate;i++)a.tick(.05*rate);
    assert.equal(a.consoleDelays,3);assert.ok(Math.abs(a.nextHero-6.8)<1e-6);
    assert.equal(a.hero.speed,2);
  }
});
test('Пропуски, замедление и второй шанс',()=>{
  const r=fight(2.5);
  r.effects.add('magic_hangover','test');r.effects.add('hasty_curse','test');
  r.resetCombat();r.beginBossFight();r.tick(3.11);
  assert.equal(r.enemy.heroAttackCycles,4);assert.equal(r.consoleDelays,1);
  r.hero.hp=1;r.tick(1);assert.equal(r.state,'second-chance');
  assert.equal(r.consoleDelays,0);assert.ok(r.revive());assert.equal(r.nextHero,.5);
});
test('Реликвия только за победу, в том числе в первой выдаче, без повторов',()=>{
  const id='third-gen-relic', eligible=r=>r.eventItemPool('legendary').some(x=>x.id===id);
  const s=fight();s.enemy.hp=0;s.completeFloor(true);assert.ok(!eligible(s));
  const r=fight();assert.ok(!eligible(r));r.hero.hp=100;r.hero.attack=2000;r.rng=()=>0;
  r.tick(.51);assert.equal(r.cleared,50);assert.equal(r.bossHealing,1250);
  assert.ok(eligible(r));assert.ok(r.chooseReward(id));assert.ok(!eligible(r));
  assert.equal(r.hero.speed,1.4);assert.equal(r.hero.damageMultiplier,1.5);
  r.startFloor();assert.equal(r.floor,51);assert.equal(r.nextHero,1/1.4);
  assert.ok(!eligible(fight()));
});
