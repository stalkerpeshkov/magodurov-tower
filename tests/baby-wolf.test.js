import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom} from '../src/game.js';
import {BOSSES,bossForFloor,REWARD_BY_ID} from '../src/data.js';
import {CHARACTER_IDS} from '../src/art.js';
import {bossIntroduction,bossStatus} from '../src/boss-ui.js';
import {inventoryScreen} from '../src/inventory.js';
function encounter(floor,hero='succubus') { const r=new Run(hero,seededRandom(42));r.cleared=floor-1;r.startFloor();return r; }
function take(r,id) {r.state='reward';r.offers=[REWARD_BY_ID[id]];assert.ok(r.chooseReward(id));}
test('Вольф только на 60 и 650: остальные встречи сохраняют исходную ротацию',()=>{
 const appearances=[];
 for(let floor=1;floor<=7000;floor++){
  const b=bossForFloor(floor);
  if(b?.id==='boss-baby-wolf')appearances.push(floor);
  else if(floor===80)assert.equal(b.id,'boss-todd');
  else if(floor===90)assert.equal(b.id,'boss-patch-keeper');
  else if(floor===70)assert.equal(b.id,'boss-vice-city-duo');
  else if(floor===50)assert.equal(b.id,'boss-vaitran');
  else if(floor%100===0)assert.equal(b.id,'boss-folika');
  else assert.equal(b, floor%10===0?BOSSES[(floor/10-1)%BOSSES.length]:null);
 }
 assert.deepEqual(appearances,[60,650]);assert.equal(bossForFloor(0),null);
 assert.ok(CHARACTER_IDS.includes('boss-baby-wolf'));
 for(const f of appearances){const r=encounter(f);assert.equal(r.state,'boss-intro');assert.equal(r.enemyId,'boss-baby-wolf');assert.equal(r.location.texture,'arena-black-abyss');}
});
test('Граф, суккуб и их сочетание: ноль лечения, роста и накопления долей, включая мультикаст и криты',()=>{
 for(const floor of [60,650])for(const hero of ['barbarian','succubus']){
  const r=encounter(floor,hero);take(r,'counts-gift');take(r,'strange-device');r.startFloor();r.beginBossFight();
  const rate=r.hero.lifeStealRate,max=r.hero.maxHp;r.hero.hp=max-20;r.healingCarry=.9;r.enemy.hp=10000;r.enemy.defense=0;r.hero.attack=40;r.hero.criticalEvery=3;r.hero.criticalMultiplier=3;r.nextHero=.01;r.nextEnemy=100;
  const events=r.tick(2);
  assert.ok(events.some(e=>e.type==='hit'&&e.from==='hero'));assert.equal(events.some(e=>e.type==='heal'),false);
  assert.equal(r.hero.hp,max-20);assert.equal(r.hero.maxHp,max);assert.equal(r.lifeStealGrowth,0);assert.equal(r.healingCarry,.9);assert.equal(r.hero.lifeStealRate,rate);
  r.hero.hp=max;r.leech(9999,[]);assert.equal(r.hero.maxHp,max);
 }
});
test('Второй шанс восстанавливает полное HP и сохраняет блокировку в повторном бою',()=>{
 const r=encounter(60);r.hero.maxHp=200;r.hero.hp=0;r.state='second-chance';assert.ok(r.revive());assert.equal(r.hero.hp,200);assert.equal(r.hero.maxHp,200);assert.equal(r.state,'boss-intro');assert.ok(r.lifeStealBlocked);r.beginBossFight();r.hero.hp=100;r.leech(1000,[]);assert.equal(r.hero.hp,100);
});
test('После победы и пропуска: награды лечат, вампиризм и рост снова работают',()=>{
 for(const floor of [60,650]){
  const r=encounter(floor);r.beginBossFight();r.hero.hp=110;r.enemy.hp=1;r.hero.attack=9999;r.strike(true,[]);
  assert.equal(r.state,'reward');assert.equal(r.hero.hp,120);assert.equal(r.bossHealing,10);assert.equal(r.cleared,floor);assert.ok(!r.lifeStealBlocked);
  assert.equal(r.offers.filter(i=>i.rarity==='legendary').length,1);
  take(r,'potion');assert.equal(r.hero.hp,120);r.startFloor();assert.ok(!r.lifeStealBlocked);r.leech(100,[]);assert.equal(r.hero.maxHp,122);assert.equal(r.hero.hp,122);
  const s=new Run('succubus');s.cleared=floor-1;take(s,'fate-scroll');assert.equal(s.cleared,floor);assert.equal(s.enemyId,'boss-baby-wolf');assert.equal(s.state,'reward');assert.ok(!s.lifeStealBlocked);
 }
});
test('Описание приёма и инвентарь явно показывают временную блокировку',()=>{
 const r=encounter(650);assert.match(bossIntroduction(r,()=>''),/Кровь не донат/);assert.match(bossIntroduction(r,()=>''),/Вампиризм не работает/);assert.match(bossStatus(r),/Вампиризм отключён/);assert.match(inventoryScreen(r,()=>''),/Отключён в этом бою/);assert.equal(new Run('succubus').hero.lifeStealRate,.06);
});
