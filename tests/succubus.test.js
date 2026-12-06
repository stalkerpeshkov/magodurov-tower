import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, rewardEligible, rewardOffers, seededRandom } from '../src/game.js';
import { HEROES, REWARD_BY_ID } from '../src/data.js';
import { inventoryScreen, inventoryMarkup } from '../src/inventory.js';
import { heroAtOffset, heroSelection } from '../src/hero-selection.js';
import { rewardDescription } from '../src/reward-description.js';

function take(run, id) { run.state = 'reward'; run.offers = [REWARD_BY_ID[id]]; return run.chooseReward(id); }

test('Леди Лайк — четвёртый герой: согласованные характеристики и врождённый вампиризм', () => {
  const run = new Run('succubus');
  assert.equal(HEROES.succubus.name, 'Леди Лайк');
  assert.deepEqual(HEROES.succubus.stats, {maxHp:120, attack:16, defense:2, speed:1.35});
  assert.equal(run.hero.hp,120); assert.equal(run.hero.lifeStealRate,.1);
  assert.equal(run.hero.overhealToMaxHp,true); assert.equal(run.lifeStealGrowth,0);
  assert.equal(heroAtOffset(Object.keys(HEROES),'archer',1),'succubus');
  assert.equal(heroAtOffset(Object.keys(HEROES),'succubus',1),'barbarian');
  const html=heroSelection({heroes:HEROES,selected:'succubus',back:'',icon:()=>'',itemIcon:()=>''});
  assert.match(html,/Жажда внимания/);assert.match(html,/Корсет роковой ошибки/);
});

test('Избыточное лечение: 118/120 +5 →123/123; при полном HP весь объём идёт в рост', () => {
  const run=new Run('succubus'), events=[];
  run.hero.hp=118;run.leech(50,events);
  assert.equal(run.hero.hp,123);assert.equal(run.hero.maxHp,123);assert.equal(run.lifeStealGrowth,3);
  run.leech(50,events);
  assert.equal(run.hero.hp,128);assert.equal(run.hero.maxHp,128);assert.equal(run.lifeStealGrowth,8);
  assert.equal(events[0].amount,5);assert.equal(events[0].maxHpGrowth,3);
});

test('Доли лечения накапливаются при полном HP; потолка роста нет', () => {
  const run=new Run('succubus');
  for(let i=0;i<10;i++)run.leech(1,[]);
  assert.equal(run.hero.maxHp,121);assert.equal(run.hero.hp,121);
  run.leech(100000,[]);
  assert.equal(run.hero.maxHp,10121);assert.equal(run.hero.hp,10121);
  run.hero.hp-=10;const max=run.hero.maxHp;run.leech(50,[]);
  assert.equal(run.hero.maxHp,max);assert.equal(run.hero.hp,max-5);
});

test('Лечение считается по снятому HP: щит, уклонение и добивание не дают лишнего роста', () => {
  const run=new Run('succubus');run.startFloor();run.enemy.hp=3;run.hero.attack=1000;
  run.strike(true,[]);
  assert.equal(run.hero.maxHp,120);assert.ok(Math.abs(run.healingCarry-.3)<1e-9);
  const shielded=new Run('succubus');shielded.startFloor();shielded.enemy.shield=9999;
  shielded.strike(true,[]);assert.equal(shielded.hero.maxHp,120);assert.equal(shielded.healingCarry,0);
  const dodge=new Run('succubus');dodge.cleared=39;dodge.startFloor();dodge.beginBossFight();dodge.enemy.incomingAttacks=4;
  dodge.strike(true,[]);assert.equal(dodge.hero.maxHp,120);assert.equal(dodge.healingCarry,0);
});

test('Зелья, обед и хлеб только лечат; предметы с явным бонусом HP работают обычным образом', () => {
  const run=new Run('succubus');run.hero.hp=119;
  for(const id of ['potion','feast','elven-bread']){assert.ok(take(run,id));assert.equal(run.hero.maxHp,120);assert.equal(run.hero.hp,120);}
  assert.equal(run.lifeStealGrowth,0);
  assert.ok(take(run,'heart'));assert.equal(run.hero.maxHp,150);
  assert.ok(take(run,'second-heart'));assert.equal(run.hero.maxHp,210);assert.equal(run.lifeStealGrowth,0);
});

test('Подарок Графа: 20%,23%,25%; четвёртая копия запрещена, у других героев остаются шесть', () => {
  const run=new Run('succubus');
  for(const expected of [.2,.23,.25]){assert.ok(take(run,'counts-gift'));assert.ok(Math.abs(run.hero.lifeStealRate-expected)<1e-9);}
  assert.equal(take(run,'counts-gift'),false);
  assert.equal(rewardEligible(REWARD_BY_ID['counts-gift'],'succubus',run.items),false);
  assert.equal(rewardEligible(REWARD_BY_ID['counts-gift'],'mage',run.items),true);
  for(let seed=1;seed<=100;seed++)assert.ok(!rewardOffers(10,seededRandom(seed),run.items,'succubus').some(i=>i.id==='counts-gift'));
  const html=inventoryMarkup(run.items,()=>'',{},'succubus');assert.match(html,/3 \/ 3/);assert.match(html,/Вампиризм: 25%/);
  assert.match(rewardDescription(REWARD_BY_ID['counts-gift'],new Run('succubus').hero,[]),/10% → 20%/);
});

test('Мультикаст лечит по каждому попаданию; рост сохраняется после возрождения и сбрасывается новым забегом', () => {
  const run=new Run('succubus');take(run,'strange-device');run.startFloor();run.enemy.hp=9999;run.enemy.defense=2;run.hero.attack=100;
  run.nextHero=.001;run.nextEnemy=100;run.tick(.01);
  assert.equal(run.hero.maxHp,134);assert.equal(run.hero.hp,134);
  run.state='second-chance';run.hero.hp=0;assert.ok(run.revive());
  assert.equal(run.hero.maxHp,134);assert.equal(run.hero.hp,134);assert.equal(run.hero.lifeStealRate,.1);
  assert.equal(new Run('succubus').hero.maxHp,120);
  assert.match(inventoryScreen(run,()=>''),/Жажда внимания/);
});

test('Обычные герои по-прежнему не наращивают HP от вампиризма', () => {
  for(const id of ['barbarian','mage','archer']){
    const run=new Run(id);take(run,'counts-gift');const max=run.hero.maxHp;
    run.leech(1000,[]);assert.equal(run.hero.maxHp,max);assert.equal(run.hero.hp,max);
  }
});
