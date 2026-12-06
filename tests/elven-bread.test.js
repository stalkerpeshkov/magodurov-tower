import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, rewardOffers, seededRandom } from '../src/game.js';
import { HEROES, REWARD_BY_ID } from '../src/data.js';
import { stackDescription } from '../src/inventory.js';
import { rewardDescription } from '../src/reward-description.js';

const bread=REWARD_BY_ID['elven-bread'];
function take(run){run.state='reward';run.offers=[bread];assert.ok(run.chooseReward(bread.id));}

test('Хлеб эльфов полностью лечит всех героев при любом максимуме HP и даёт +0,15 скорости',()=>{
 for(const heroId of Object.keys(HEROES))for(const maxHp of [HEROES[heroId].stats.maxHp,1000,1379]){
  const run=new Run(heroId);run.hero.maxHp=maxHp;run.hero.hp=1;run.healingCarry=0.8;
  take(run);assert.equal(run.hero.hp,maxHp);assert.equal(run.hero.speed,HEROES[heroId].stats.speed+0.15);
  assert.equal(run.itemHealing[bread.id],maxHp-1);assert.equal(run.healingCarry,heroId === 'succubus' ? 0.8 : 0);
  assert.equal(run.chooseReward(bread.id),false);
 }
});
test('скорость хлеба складывается при повторах даже при полном HP и сохраняется между этажами',()=>{
 const run=new Run('archer');take(run);take(run);
 assert.ok(Math.abs(run.hero.speed-1.95)<1e-9);assert.equal(run.itemHealing[bread.id],0);
 run.startFloor();assert.ok(Math.abs(run.nextHero-1/1.95)<1e-9);
 const lines=stackDescription(bread,2,0);assert.match(lines[0],/полностью восстанавливает HP/);assert.equal(lines[1],'Атак/сек: +0,3');
 assert.match(rewardDescription(bread,run.hero,run.items),/Полностью восстанавливает HP; \+0,15/);
});
test('взвешенное выпадение хлеба реже обеих лечилок, три карточки остаются разными',()=>{
 const counts={potion:0,feast:0,'elven-bread':0};
 for(let seed=0;seed<30000;seed++){
  const offers=rewardOffers(1,seededRandom(seed));assert.equal(new Set(offers.map(r=>r.id)).size,3);
  for(const item of offers)if(item.id in counts)counts[item.id]++;
 }
 assert.ok(counts['elven-bread']>500);
 assert.ok(counts['elven-bread']<counts.potion*0.15);assert.ok(counts['elven-bread']<counts.feast*0.15);
});
test('редкий хлеб не занимает гарантированную легендарную или проклятую карточку',()=>{
 let seen=false;
 for(const floor of [5,10,15,20])for(let seed=0;seed<500;seed++){
  const offers=rewardOffers(floor,seededRandom(seed));const special=offers.filter(r=>r.rarity);
  assert.equal(offers.length,3);assert.equal(special.length,1);
  if(floor%10===0)assert.equal(special[0].rarity,'legendary');
  seen ||= offers.some(r=>r.id===bread.id);
 }
 assert.ok(seen);
});
