import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,damage,rewardOffers,seededRandom,rewardEligible} from '../src/game.js';
import {REWARD_BY_ID,HEROES} from '../src/data.js';
import {rewardDescription} from '../src/reward-description.js';
import {stackDescription,inventoryMarkup} from '../src/inventory.js';
function take(r,id){r.state='reward';r.offers=[REWARD_BY_ID[id]];return r.chooseReward(id);}
test('Пороги 5/15/20 не обходятся мультиклассом и рэроллами',()=>{
 for(const hero of Object.keys(HEROES))for(const floor of [1,4,5,10,14,15,19,20])for(let seed=0;seed<100;seed++){
  const r=new Run(hero,seededRandom(seed));r.cleared=floor;r.state='reward';r.items=['safety-textbook'];r.offers=rewardOffers(floor,r.rng,r.items,hero);r.rewardRarity=r.offers.find(i=>i.rarity)?.rarity??null;
  for(let n=0;n<3;n++){
   assert.equal(r.offers.length,3);assert.equal(new Set(r.offers.map(i=>i.id)).size,3);
   for(const i of r.offers)assert.ok(floor>=(i.minFloor??1));
   if(n<2)assert.ok(r.rerollRewards());
  }
 }
 for(const [id,floor]of [['safety-textbook',14],['laser-designator',4],['folya-blessing',19]])assert.equal(rewardEligible(REWARD_BY_ID[id],'archer',[],floor),false);
 const r=new Run('archer');r.cleared=14;assert.equal(take(r,'safety-textbook'),false);
});
test('Статистика особых наград: 25/75 между боссами, гарантированная легендарная после босса, Фоля около 1%',()=>{
 const rng=seededRandom(813);let legendary=0,folya=0;const trials=30000;
 for(let i=0;i<trials;i++){
  const odd=rewardOffers(25,rng);legendary+=odd.some(x=>x.rarity==='legendary');
  const boss=rewardOffers(20,rng);assert.equal(boss.filter(x=>x.rarity==='legendary').length,1);folya+=boss.some(x=>x.id==='folya-blessing');
 }
 assert.ok(legendary/trials>.24&&legendary/trials<.26);assert.ok(folya/trials>.008&&folya/trials<.015);
});
test('Броня блокирует максимум 85% до порчи/проклятий, у героя и врага; Видок по-прежнему обнуляет попадание',()=>{
 assert.equal(damage({attack:100},{defense:9999}),15);assert.equal(damage({attack:100,damageMultiplier:.75},{defense:9999,damageTakenMultiplier:1.2}),14);
 assert.equal(damage({attack:100},{defense:10}),90);assert.equal(damage({attack:1},{defense:9999}),1);
 const r=new Run('barbarian');r.startFloor();r.hero.defense=9999;r.enemy.attack=100;r.hero.evadeEvery=5;r.hero.incomingAttacks=4;const e=[];r.strike(false,e);assert.equal(e[0].damage,0);
});
test('Мультикаст 100% +50% учитывает броню, криты, щит и фактический вампиризм',()=>{
 const r=new Run('archer');take(r,'strange-device');take(r,'laser-designator');take(r,'counts-gift');r.startFloor();r.hero.hp=100;r.hero.attack=20;r.enemy.defense=4;r.enemy.hp=9999;r.enemy.shield=5;r.nextHero=.01;r.nextEnemy=100;
 const hits=r.tick(1/r.hero.speed+.01).filter(e=>e.type==='hit');assert.deepEqual(hits.map(e=>e.damage),[11,8,48,8]);assert.equal(r.hero.hp,107);assert.equal(r.hero.secondHitScale,.5);
});
test('Первая и повторные копии щита/реликвии совпадают с карточками и инвентарём',()=>{
 const r=new Run('barbarian');take(r,'paladin-shield');assert.equal(r.hero.defense,9.75);take(r,'paladin-shield');assert.equal(r.hero.defense,12.75);
 assert.match(rewardDescription(REWARD_BY_ID['paladin-shield'],r.hero,r.items),/12,75 → 15,75/);
 take(r,'pretenders-relic');assert.equal(r.hero.damageMultiplier,1.2);take(r,'pretenders-relic');assert.equal(r.hero.damageMultiplier,1.26);
 assert.match(stackDescription(REWARD_BY_ID['pretenders-relic'],2)[0],/×1,26/);
 assert.ok(!inventoryMarkup(r.items,()=>'',{},'barbarian').includes('NaN'));
});
test('Фоля по-прежнему +20 и одна копия, у Леди Лайк прежний безлимитный рост',()=>{
 const r=new Run('succubus');r.cleared=20;assert.ok(take(r,'folya-blessing'));assert.equal(r.hero.defense,22);assert.equal(take(r,'folya-blessing'),false);r.hero.hp=r.hero.maxHp;r.leech(100000,[]);assert.equal(r.hero.maxHp,10120);assert.equal(r.hero.hp,10120);
});
