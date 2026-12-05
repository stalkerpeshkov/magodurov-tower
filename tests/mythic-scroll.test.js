import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom,rewardOffers} from '../src/game.js';
import {HEROES,REWARD_BY_ID} from '../src/data.js';
import {stackDescription} from '../src/inventory.js';

const scroll=REWARD_BY_ID['fate-scroll'];
function rewardsAt(hero,cleared){const run=new Run(hero,seededRandom(15));run.cleared=cleared;run.floor=cleared;run.state='reward';run.offers=[scroll];return run;}

test('мифический свиток пропускает ровно следующий этаж и сохраняет характеристики всех героев',()=>{
 for(const heroId of Object.keys(HEROES)){
  const run=rewardsAt(heroId,6);run.hero.hp=31;run.healingCarry=0.4;run.secondChanceUsed=true;
  const stats={...run.hero};assert.ok(run.chooseReward(scroll.id));
  assert.equal(run.cleared,7);assert.equal(run.floor,7);assert.equal(run.state,'reward');assert.ok(run.skippedFloor);
  assert.deepEqual(run.hero,stats);assert.equal(run.healingCarry,0.4);assert.equal(run.secondChanceUsed,true);
  assert.equal(run.items.filter(id=>id===scroll.id).length,1);assert.equal(run.offers.length,3);
  assert.deepEqual(run.tick(100),[]);assert.equal(run.startFloor(),false);
  const normal=run.offers.find(r=>!r.skipFloor);assert.ok(run.chooseReward(normal.id));
  assert.ok(run.startFloor());assert.equal(run.floor,8);assert.equal(run.skippedFloor,false);
 }
});
test('пропущенные пятые этажи сохраняют особые награды; боссы пропускаются без предупреждения и дают легендарку',()=>{
 for(const cleared of [4,9,19,29,39,49]){
  const run=rewardsAt('barbarian',cleared);assert.ok(run.chooseReward(scroll.id));
  const special=run.offers.filter(r=>r.rarity);assert.equal(special.length,1);
  if((cleared+1)%10===0){assert.ok(run.isBoss);assert.equal(special[0].rarity,'legendary');assert.equal(run.enemy.hp,0);assert.equal(run.beginBossFight(),false);}
  else assert.equal(run.isBoss,false);
 }
});
test('устаревшая карточка не может повторно применить свиток к уже новому выбору наград',()=>{
 const run=rewardsAt('mage',9);const oldVersion=run.rewardVersion;
 assert.ok(run.chooseReward(scroll.id,oldVersion));
 run.offers=[scroll];
 assert.equal(run.chooseReward(scroll.id,oldVersion),false);assert.equal(run.cleared,10);
 const newVersion=run.rewardVersion;assert.ok(run.chooseReward(scroll.id,newVersion));
 assert.equal(run.cleared,11);assert.equal(run.items.length,2);
 assert.match(stackDescription(scroll,2)[0],/Пропущено этажей без боя: 2/);
});
test('свиток нельзя применить в бою, при смерти или после завершения забега',()=>{
 for(const state of ['ready','battle','boss-intro','second-chance','defeat']){
  const run=rewardsAt('archer',4);run.state=state;
  assert.equal(run.chooseReward(scroll.id),false);assert.equal(run.cleared,4);
 }
});
test('обычная победа создаёт новую версию выбора наград',()=>{
 const run=new Run('barbarian',seededRandom(3));run.startFloor();run.enemy.hp=1;
 run.nextHero=0.1;run.nextEnemy=20;const version=run.rewardVersion;run.tick(1);
 assert.equal(run.rewardVersion,version+1);assert.equal(run.skippedFloor,false);
});
test('мифический свиток существенно реже хлеба и не вытесняет гарантированную легендарку',()=>{
 let count=0,bread=0;
 for(let seed=0;seed<100000;seed++){
  const offers=rewardOffers(1,seededRandom(seed));assert.equal(new Set(offers.map(r=>r.id)).size,3);
  count+=offers.some(r=>r.id===scroll.id);bread+=offers.some(r=>r.id==='elven-bread');
 }
 assert.ok(count>40&&count<220);assert.ok(count<bread/20);
 for(let seed=0;seed<100;seed++)assert.equal(rewardOffers(10,seededRandom(seed)).filter(r=>r.rarity==='legendary').length,1);
});
