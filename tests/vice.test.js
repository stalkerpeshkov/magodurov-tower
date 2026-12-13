import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom} from '../src/game.js';
import {bossForFloor,REWARD_BY_ID} from '../src/data.js';

function fight(star=false) {
  const r=new Run('barbarian',seededRandom(72));
  r.cleared=69;
  Object.assign(r.hero,{hp:20000,maxHp:20000,speed:1,attack:40,defense:0});
  if(star)r.applyReward(REWARD_BY_ID.sixth_star);
  r.startFloor();
  return r;
}
test('Duo: unique floor, final stats and intro',()=>{
  for(let n=1;n<=7000;n++)assert.equal(bossForFloor(n)?.id==='boss-vice-city-duo',n===70);
  const r=fight(),e=r.enemy;
  assert.deepEqual([e.hp,e.attack,e.defense],[1850,115,20]);
  assert.ok(Math.abs(e.speed-.85)<1e-10);
  assert.ok(r.boss.lines.includes(r.boss.line));
  r.tick(50);assert.equal(r.wantedLevel,0);
});
for(const speed of [1,1.5,2])test('Game clock ×'+speed,()=>{
  const r=fight(true);r.beginBossFight();
  const earned=[];
  for(let frame=1;frame<=2400/speed;frame++){
    const events=r.tick(speed/60);
    earned.push(...events.filter(e=>e.type==='wanted').map(e=>e.level));
    assert.equal(r.wantedLevel,Math.min(5,Math.floor(frame*speed/240)));
    assert.equal(r.starBonus,5*Math.min(6,Math.floor(frame*speed/300)));
  }
  assert.deepEqual(earned,[1,2,3,4,5]);
  assert.equal(r.hero.speed,1);
  assert.equal(r.hero.damageMultiplier,1);
});
test('Direct damage at exact thresholds, with armor and temporary effects',()=>{
  for(const [id,k] of [['rusty_blade',.85],['grandpa_doping',1.25]]){
    const r=fight(true);
    r.effects.add(id,'test'); r.hero.defense=15;r.beginBossFight();
    r.nextEnemy=4;r.enemy.speed=.25;
    for(let i=1;i<=30;i++){
      const hits=r.tick(1).filter(e=>e.type==='hit');
      assert.equal(hits[0].damage,Math.round(20*(k*(1+Math.floor(i/5)*.05))));
      if(i%4===0)assert.equal(hits[1].damage,Math.round(100*(1+Math.min(5,i/4)/10)));
    }
  }
});
test('Victory, healing, card unlock, unique copy and floor 71',()=>{
  const r=fight();
  const eligible=()=>r.eventItemPool('legendary').some(x=>x.id==='sixth_star');
  assert.ok(!eligible());r.beginBossFight();r.tick(8);r.hero.attack=3000;r.tick(1);
  assert.equal(r.wantedLevel,0);assert.equal(r.cleared,70);
  assert.ok(r.bossHealing>0);assert.equal(r.offers.length,3);
  assert.ok(eligible());assert.ok(!r.items.includes('sixth_star'));
  r.offers=[REWARD_BY_ID.sixth_star];assert.ok(r.chooseReward('sixth_star'));
  assert.ok(!eligible());r.startFloor();assert.equal(r.floor,71);assert.equal(r.starBonus,0);
});
test('Scroll and revival do not retain stars or unlock card',()=>{
  const r=new Run('mage',seededRandom(123));
  r.cleared=69;r.state='reward';r.offers=[REWARD_BY_ID['fate-scroll']];
  assert.ok(r.chooseReward('fate-scroll'));
  assert.equal(r.cleared,70);assert.equal(r.skippedFloor,true);
  assert.equal(r.bossHealing,0);assert.ok(!r.eventItemPool('legendary').some(x=>x.id==='sixth_star'));
  const s=fight(true);s.beginBossFight();s.tick(10);s.hero.hp=1;s.tick(2);
  assert.equal(s.state,'second-chance');assert.equal(s.wantedLevel+s.starBonus,0);
  s.revive();s.beginBossFight();s.tick(3);assert.equal(s.wantedLevel+s.starBonus,0);
});

test('Sixth star is reset at victory, without losing the item',()=>{
  const r=fight(true);r.beginBossFight();r.tick(31);
  assert.equal(r.starBonus,30);
  r.hero.attack=4000;r.tick(1);
  assert.equal(r.state,'reward');assert.equal(r.starBonus,0);
  assert.ok(r.chooseReward(r.offers.find(i=>!i.skipFloor).id));
  r.startFloor();r.tick(4);assert.equal(r.starBonus,0);
  assert.ok(r.items.includes('sixth_star'));
});
