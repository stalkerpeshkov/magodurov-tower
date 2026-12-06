import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, damage, rewardOffers, seededRandom } from '../src/game.js';
import { SPECIAL_REWARDS } from '../src/data.js';
import { rewardDescription } from '../src/reward-description.js';

function take(run, id) {
  run.state = 'reward'; run.offers = SPECIAL_REWARDS;
  assert.equal(run.chooseReward(id), true);
}
function training(run) {
  run.startFloor(); run.enemy.hp = run.enemy.maxHp = 10000; run.enemy.defense = 0;
  run.hero.attack = 10; run.hero.speed = 1; run.nextHero = 1; run.nextEnemy = 100;
}

test('в пуле десять легендарных предметов, все доступны с двадцатого этажа', () => {
  assert.equal(SPECIAL_REWARDS.filter(item => item.rarity === 'legendary').length, 10);
  const ids = new Set();
  for (let seed = 0; seed < 1500; seed++) for (const item of rewardOffers(20, seededRandom(seed))) if (item.rarity === 'legendary') ids.add(item.id);
  assert.equal(ids.size, 10);
});

test('Подарок Графа накапливает 10% лечения без округления каждого малого удара', () => {
  const run = new Run('barbarian'); take(run, 'counts-gift'); training(run); run.hero.hp = 100;
  run.hero.attack = 5;
  const events = run.tick(20);
  assert.equal(run.hero.lifeStealRate, 0.1); assert.equal(run.hero.hp, 110);
  assert.equal(events.filter(event => event.type === 'heal').length, 10);
  assert.ok(run.healingCarry < 1e-8);
});

test('вампиризм считает только реально снятые HP, без урона по щиту и избыточного урона', () => {
  const run = new Run('barbarian'); take(run, 'counts-gift'); training(run); run.hero.hp = 100;
  run.enemy.shield = 10; run.tick(1);
  assert.equal(run.healingCarry, 0);
  run.hero.attack = 999; run.enemy.hp = 3;
  const hits = run.tick(1);
  assert.equal(hits.find(event => event.type === 'hit').damage, 3);
  assert.equal(run.hero.hp, 100); assert.ok(Math.abs(run.healingCarry - 0.3) < 1e-9);
});

test('копии Подарка Графа дают 10→13→16→19→22→25%, затем потолок', () => {
  const run = new Run('barbarian');
  for (const expected of [0.1, 0.13, 0.16, 0.19, 0.22, 0.25]) {
    take(run, 'counts-gift'); assert.ok(Math.abs(run.hero.lifeStealRate - expected) < 1e-9);
  }
  assert.equal(run.chooseReward('counts-gift'), false);
  assert.equal(run.hero.lifeStealRate, 0.25);
  const fresh = new Run('barbarian'); assert.equal(fresh.hero.lifeStealRate, 0);
});

test('кинжал перестаёт выпадать после шести копий, но доступен до предела', () => {
  let found = false;
  for (let seed = 0; seed < 200; seed++) {
    const capped = rewardOffers(10, seededRandom(seed), Array(6).fill('counts-gift'));
    assert.equal(capped.some(item => item.id === 'counts-gift'), false);
    const beforeCap = rewardOffers(10, seededRandom(seed), Array(5).fill('counts-gift'));
    found ||= beforeCap.some(item => item.id === 'counts-gift');
  }
  assert.equal(found, true);
});

test('карточка кинжала показывает фактический прирост вампиризма', () => {
  const run = new Run('barbarian'); const gift = SPECIAL_REWARDS.find(item => item.id === 'counts-gift');
  assert.equal(rewardDescription(gift, run.hero, run.items), 'Вампиризм: 0% → 10% (макс. 25%)');
  take(run, 'counts-gift');
  assert.equal(rewardDescription(gift, run.hero, run.items), 'Вампиризм: 10% → 13% (макс. 25%)');
  for (let i = 0; i < 4; i++) take(run, 'counts-gift');
  assert.equal(rewardDescription(gift, run.hero, run.items), 'Вампиризм: 22% → 25% (макс. 25%)');
});

test('лечение не запасается при полном HP и не превышает максимум', () => {
  const run = new Run('barbarian'); take(run, 'counts-gift'); training(run);
  run.hero.attack = 1000; run.tick(1); assert.equal(run.healingCarry, 0);
  run.hero.hp = 159; run.tick(1); assert.equal(run.hero.hp, 160); assert.equal(run.healingCarry, 0);
  run.hero.hp = 100; run.healingCarry = 0.9; run.state = 'reward';
  run.offers = [{ id: 'test-heal', stat: 'hp', value: 100 }]; run.chooseReward('test-heal');
  assert.equal(run.hero.hp, 160); assert.equal(run.healingCarry, 0);
  const fresh = new Run('barbarian'); assert.equal(fresh.healingCarry, 0); assert.equal(fresh.hero.lifeStealRate, 0);
});

test('Щит Паладина даёт +15% текущей защиты и затем +4, Реликвия — урон после защиты', () => {
  const run = new Run('barbarian'); take(run, 'paladin-shield');
  assert.equal(run.hero.defense, 9.75);
  take(run, 'paladin-shield'); assert.ok(Math.abs(run.hero.defense - 12.75) < 1e-8);
  run.hero.attack = 25; take(run, 'pretenders-relic');
  assert.equal(run.hero.attack, 25); assert.equal(damage(run.hero, { defense: 5 }), 24);
  take(run, 'pretenders-relic'); assert.equal(damage(run.hero, { defense: 5 }), 25);
});

test('мультикаст даёт два последовательных попадания за один интервал', () => {
  const run = new Run('barbarian'); take(run, 'strange-device'); training(run);
  const hp = run.enemy.hp;
  const hits = run.tick(1).filter(event => event.type === 'hit');
  assert.equal(hits.length, 2); assert.deepEqual(hits.map(event => event.comboIndex), [1, 2]);
  assert.equal(run.enemy.hp, hp - 15); assert.equal(run.nextHero, 2);
  assert.deepEqual(run.tick(0.5), []);
});

test('второе попадание не бьёт труп и не выдаёт повторную награду', () => {
  const run = new Run('barbarian'); take(run, 'strange-device'); training(run); run.enemy.hp = 1;
  const events = run.tick(1);
  assert.equal(events.filter(event => event.type === 'hit').length, 1);
  assert.equal(events.filter(event => event.type === 'reward').length, 1);
  assert.equal(run.cleared, 1);
});

test('два попадания по отдельности расходуют щит и счётчик ХОДА КОТАМИ', () => {
  const shield = new Run('barbarian'); take(shield, 'strange-device'); training(shield); shield.enemy.shield = 15;
  const shieldHits = shield.tick(1).filter(event => event.type === 'hit');
  assert.deepEqual(shieldHits.map(event => event.damage), [0, 0]);
  assert.deepEqual(shieldHits.map(event => event.absorbed), [10, 5]);
  const cats = new Run('barbarian'); take(cats, 'strange-device'); cats.cleared = 39; training(cats); cats.beginBossFight();
  cats.enemy.incomingAttacks = 4;
  const hits = cats.tick(1).filter(event => event.type === 'hit');
  assert.deepEqual(hits.map(event => event.dodged), [true, false]);
  assert.deepEqual(hits.map(event => event.damage), [0, 5]);
  assert.equal(cats.enemy.incomingAttacks, 6);
});

test('Видок отменяет пятый и десятый входящие удары, его счётчик не зависит от атак героя', () => {
  const run = new Run('barbarian'); take(run, 'vidocq-mask'); training(run);
  run.hero.hp = run.hero.maxHp = 1000; run.nextHero = 100; run.nextEnemy = 1; run.enemy.speed = 1;
  const hits = run.tick(10).filter(event => event.type === 'hit');
  assert.deepEqual(hits.map(event => event.masked), [false, false, false, false, true, false, false, false, false, true]);
  assert.equal(hits[4].damage, 0); assert.equal(hits[9].damage, 0);
  assert.equal(run.hero.incomingAttacks, 10);
});

test('Видок блокирует и усиленный удар босса; счётчик сбрасывается между боями', () => {
  const run = new Run('barbarian'); take(run, 'vidocq-mask'); run.cleared = 9; run.startFloor(); run.beginBossFight();
  run.hero.hp = run.hero.maxHp = 10000; run.nextHero = 100; run.nextEnemy = 1; run.enemy.speed = 1;
  const hits = run.tick(15).filter(event => event.type === 'hit');
  assert.equal(hits[14].heavy, true); assert.equal(hits[14].masked, true); assert.equal(hits[14].damage, 0);
  run.state = 'ready'; run.cleared = 10; run.startFloor(); assert.equal(run.hero.incomingAttacks, 0);
});

test('мультикаст и Видок не усиливаются повторно и не предлагаются повторно', () => {
  const run = new Run('mage'); take(run, 'strange-device');
  assert.equal(run.chooseReward('strange-device'), false);
  run.state = 'reward'; run.offers = SPECIAL_REWARDS;
  assert.equal(run.chooseReward('strange-device'), false);
  take(run, 'vidocq-mask');
  assert.equal(run.hero.hitsPerAttack, 2); assert.equal(run.hero.evadeEvery, 5);
  for (let seed = 0; seed < 100; seed++) {
    const offers = rewardOffers(10, seededRandom(seed), run.items);
    assert.equal(offers.some(item => item.id === 'strange-device' || item.id === 'vidocq-mask'), false);
  }
});

test('Кот в мешке не меняет характеристики и не раскрывает пустышку в игровом описании', () => {
  const run = new Run('barbarian');
  const stats = { ...run.hero }; take(run, 'cat-in-bag');
  assert.deepEqual(run.hero, stats); assert.deepEqual(run.items, ['cat-in-bag']);
  const item = SPECIAL_REWARDS.find(item => item.id === 'cat-in-bag');
  assert.equal(item.effect, 'Неизвестный эффект');
  assert.ok(!/пустыш|никакого|нет эффект/i.test(item.effect + item.joke));
});
