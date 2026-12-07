import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom, rewardOffers } from '../src/game.js';
import { HEROES, REWARD_BY_ID } from '../src/data.js';
import { flaskState, consumablesInventory } from '../src/consumables-ui.js';
import { inventoryScreen } from '../src/inventory.js';
const id='sturdy-flask', item=REWARD_BY_ID[id];
function grant(r){r.state='reward';r.offers=[item];return r.chooseReward(id);}

test('Каждый герой начинает с одной флаской отдельно от постоянных улучшений',()=>{
  for(const hero of Object.keys(HEROES)){
    const r=new Run(hero);assert.equal(r.consumables[id],1);assert.deepEqual(r.items,[]);
    assert.match(consumablesInventory(r,()=>''),/В ЗАПАСЕ: 1 \/ 2/);
    assert.equal(r.useConsumable(id),0);assert.equal(r.consumables[id],1);
  }
});

test('Выбор фласки только пополняет запас; полный запас исключается из наград и рэроллов',()=>{
  const r=new Run('barbarian',seededRandom(7));r.hero.hp=10;
  assert.ok(grant(r));assert.equal(r.hero.hp,10);assert.equal(r.consumables[id],2);
  assert.equal(grant(r),false);assert.equal(r.consumables[id],2);
  for(const floor of [1,5,10,20])for(let seed=0;seed<100;seed++){
    r.cleared=floor;r.state='reward';r.rng=seededRandom(seed);r.rerollsRemaining=2;
    r.offers=rewardOffers(floor,r.rng,r.items,r.heroId,null,r.consumables);
    r.rewardRarity=r.offers.find(i=>i.rarity)?.rarity??null;
    for(let n=0;n<3;n++){
      assert.equal(r.offers.some(i=>i.id===id),false);
      assert.equal(r.offers.filter(i=>i.rarity).length,floor%5===0?1:0);
      if(n<2)assert.ok(r.rerollRewards());
    }
  }
});

test('В бою расходуется ровно одна доза; лечение 75% округляется и ограничено недостающим HP',()=>{
  const r=new Run('barbarian');r.startFloor();r.hero.maxHp=603;r.hero.hp=1;
  const enemy={...r.enemy},time=r.time,nextHero=r.nextHero;
  assert.equal(r.useConsumable(id),452);assert.equal(r.hero.hp,453);assert.equal(r.consumables[id],0);
  assert.equal(r.useConsumable(id),0);assert.equal(r.hero.hp,453);
  assert.deepEqual(r.enemy,enemy);assert.equal(r.time,time);assert.equal(r.nextHero,nextHero);
  assert.equal(r.consumablesUsed[id],1);assert.equal(r.consumableHealing[id],452);
  assert.ok(grant(r));assert.equal(r.consumables[id],1);
  r.startFloor();assert.equal(r.useConsumable(id),150);assert.equal(r.hero.hp,603);
  assert.equal(r.consumableHealing[id],602);assert.equal(r.consumablesUsed[id],2);
});

test('Полное HP, смерть и экраны вне боя не расходуют запас; интерфейс блокирует паузу и инвентарь',()=>{
  const r=new Run('mage');r.startFloor();assert.equal(r.useConsumable(id),0);assert.equal(r.consumables[id],1);
  r.hero.hp=1;
  assert.equal(flaskState(r,false).disabled,false);assert.equal(flaskState(r,true).disabled,true);
  for(const state of ['ready','reward','boss-intro','second-chance','defeat']){
    r.state=state;assert.equal(r.useConsumable(id),0);assert.equal(r.consumables[id],1);
  }
  r.state='battle';r.hero.hp=0;assert.equal(r.useConsumable(id),0);
  r.hero.hp=1;assert.equal(r.useConsumable('unknown'),0);
});

test('Расход сохраняется после смерти, возрождения и смены этажа; новый забег снова даёт одну дозу',()=>{
  const r=new Run('archer');r.startFloor();r.hero.hp=1;r.useConsumable(id);
  r.hero.hp=0;r.state='second-chance';r.revive();assert.equal(r.consumables[id],0);
  r.completeFloor();r.chooseReward(r.offers.find(i=>i.id!==id&&i.id!=='fate-scroll').id);r.startFloor();
  assert.equal(r.consumables[id],0);assert.equal(r.consumablesUsed[id],1);
  assert.ok(grant(r));assert.equal(r.consumables[id],1);
  assert.equal(new Run('archer').consumables[id],1);
});

test('Фласка не разгоняет HP суккуба, работает против Вольфа и отдельно показана в инвентаре',()=>{
  const r=new Run('succubus');r.cleared=59;r.startFloor();r.beginBossFight();r.hero.hp=10;
  assert.ok(r.lifeStealBlocked);assert.equal(r.useConsumable(id),90);
  assert.equal(r.hero.hp,100);assert.equal(r.hero.maxHp,120);assert.equal(r.lifeStealGrowth,0);
  assert.deepEqual(r.itemHealing,{});assert.ok(grant(r));
  const html=inventoryScreen(r,()=>'<i></i>');
  assert.match(html,/В ЗАПАСЕ: 1 \/ 2/);assert.match(html,/Использовано: 1. Восстановлено: 90 HP/);
  assert.ok(!html.includes('data-item="sturdy-flask"'));assert.ok(!/undefined|NaN/.test(html));
});

test('Фласка — редкая награда: появляется примерно вдвое реже хлеба при свободном запасе',()=>{
  let flasks=0,bread=0;const rng=seededRandom(321);
  for(let n=0;n<30000;n++){
    const offers=rewardOffers(1,rng,[],'barbarian',null,{[id]:1});
    flasks+=offers.some(i=>i.id===id);bread+=offers.some(i=>i.id==='elven-bread');
  }
  assert.equal(item.tier,'rare');assert.ok(flasks>200);assert.ok(flasks/bread>.35&&flasks/bread<.7);
});
