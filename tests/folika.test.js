import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom} from '../src/game.js';
import {bossForFloor,REWARD_BY_ID} from '../src/data.js';
import {CHARACTER_IDS} from '../src/art.js';
import {bossIntroduction,bossStatus} from '../src/boss-ui.js';
function encounter(floor=100,hero='barbarian') {const r=new Run(hero,seededRandom(9));r.hero.maxHp=1000;r.hero.hp=1000;r.hero.defense=10;r.cleared=floor-1;r.startFloor();r.beginBossFight();r.enemy.attack=100;r.enemy.speed=1;r.nextEnemy=1;r.nextHero=100;return r;}
test('Фолика каждый сотый этаж, Вольф по-прежнему только 60/650',()=>{
 for(let floor=1;floor<=7000;floor++){
  const boss=bossForFloor(floor);
  if(floor%100===0)assert.equal(boss.id,'boss-folika');
  else assert.notEqual(boss?.id,'boss-folika');
 }
 for(const floor of [60,650])assert.equal(bossForFloor(floor).id,'boss-baby-wolf');
 assert.ok(CHARACTER_IDS.includes('boss-folika'));
});
test('Четыре атаки дают 1/2/1/2 попадания, с надбавкой 1% и коэффициентом 65% до брони',()=>{
 const r=encounter();const events=r.tick(4).filter(e=>e.type==='hit');
 assert.deepEqual(events.map(e=>e.damage),[100,62,62,100,62,62]);
 assert.deepEqual(events.map(e=>e.comboIndex),[1,1,2,1,1,2]);
 assert.equal(r.enemy.attacks,4);assert.equal(r.hero.incomingAttacks,6);
});
test('Надбавка фиксируется по максимуму, а не текущему HP; рост суккуба не меняет её внутри боя',()=>{
 const r=encounter(100,'succubus');r.hero.hp=100;r.hero.maxHp=2000;
 assert.equal(r.enemy.heroMaxHpAtStart,1000);
 r.hero.hp=2000;const hit=r.tick(1).find(e=>e.type==='hit');assert.equal(hit.damage,100);
 r.leech(1000,[]);assert.ok(r.hero.hp>1900);assert.ok(!r.lifeStealBlocked);
});
test('Порча и множитель входящего урона действуют на базовую часть и HP-надбавку',()=>{
 const r=encounter();r.enemy.damageMultiplier=.75;r.hero.damageTakenMultiplier=1.2;
 assert.deepEqual(r.tick(2).filter(e=>e.type==='hit').map(e=>e.damage),[90,55,55]);
});
test('Видок считает попадания отдельно и отменяет пятое, включая часть двойной атаки',()=>{
 const r=encounter();r.hero.evadeEvery=5;const hits=r.tick(4).filter(e=>e.type==='hit');
 assert.deepEqual(hits.map(e=>e.masked),[false,false,false,false,true,false]);assert.equal(hits[4].damage,0);assert.equal(hits[5].damage,62);
});
test('Смерть на первом попадании двойной атаки останавливает её и предлагает второй шанс',()=>{
 const r=encounter();r.enemy.attacks=1;r.hero.hp=1;
 const hits=r.tick(1).filter(e=>e.type==='hit');assert.equal(hits.length,1);assert.equal(r.state,'second-chance');
 assert.ok(r.revive());assert.equal(r.hero.hp,1000);assert.equal(r.enemy.attacks,0);assert.equal(r.hero.incomingAttacks,0);assert.equal(r.enemy.heroMaxHpAtStart,1000);assert.equal(r.state,'boss-intro');
});
test('Победа даёт легендарную карточку, свиток пропускает Фолику, бонус не переносится на следующий этаж',()=>{
 const r=encounter();r.enemy.hp=1;r.hero.attack=99999;r.strike(true,[]);assert.equal(r.cleared,100);assert.equal(r.state,'reward');assert.equal(r.offers.filter(i=>i.rarity==='legendary').length,1);
 r.chooseReward(r.offers[0].id);r.startFloor();assert.equal(r.floor,101);assert.equal(r.boss,null);assert.equal(r.enemy.heroMaxHpAtStart,undefined);
 const s=new Run('mage');s.cleared=99;s.state='reward';s.offers=[REWARD_BY_ID['fate-scroll']];assert.ok(s.chooseReward('fate-scroll'));assert.equal(s.cleared,100);assert.equal(s.state,'reward');assert.equal(s.enemyId,'boss-folika');
});
test('Вступление и статус объясняют двойную атаку и процент HP',()=>{
 const r=encounter();const html=bossIntroduction(r,()=> '');assert.match(html,/Двойное благословение/);assert.match(html,/1%/);assert.match(html,/65%/);assert.match(bossStatus(r),/обычная/);r.tick(1);assert.match(bossStatus(r),/двойная/);r.tick(1);assert.match(bossStatus(r),/обычная/);
});
