import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { SPECIAL_REWARDS } from '../src/data.js';

function lose(run) {
  if (run.state === 'boss-intro') run.beginBossFight();
  run.hero.hp = 1; run.hero.incomingAttacks = 0;
  run.nextEnemy = 0.01; run.nextHero = 100;
  return run.tick(1);
}

test('первая смерть останавливает бой и предлагает второй шанс без наград', () => {
  const run = new Run('mage', seededRandom(3)); run.startFloor();
  const events = lose(run);
  assert.equal(run.hero.hp, 0); assert.equal(run.state, 'second-chance');
  assert.equal(run.cleared, 0); assert.deepEqual(run.offers, []);
  assert.equal(events.filter(event => event.type === 'second-chance').length, 1);
  assert.deepEqual(run.tick(100), []); assert.equal(run.startFloor(), false);
  assert.equal(run.chooseReward('potion'), false);
});

test('воскрешение сохраняет этаж, противника, RNG, сборку и восстанавливает обе стороны', () => {
  let calls = 0; const rng = seededRandom(5);
  const run = new Run('barbarian', () => { calls++; return rng(); });
  for (const id of ['counts-gift', 'hungry-axe', 'second-heart', 'strange-device', 'vidocq-mask']) {
    run.state = 'reward'; run.offers = SPECIAL_REWARDS; run.chooseReward(id);
  }
  run.cleared = 6; run.startFloor();
  const enemyId = run.enemyId, location = run.location, initialEnemy = { ...run.enemy }, items = [...run.items];
  const hero = { ...run.hero };
  run.enemy.hp = 1; run.enemy.shield = 40; run.healingCarry = 0.75;
  lose(run); const callsBefore = calls;
  assert.equal(run.revive(), true);
  assert.equal(run.revive(), false);
  assert.equal(calls, callsBefore); assert.equal(run.floor, 7); assert.equal(run.cleared, 6);
  assert.equal(run.enemyId, enemyId); assert.equal(run.location, location);
  assert.deepEqual(run.enemy, initialEnemy); assert.deepEqual(run.items, items);
  assert.deepEqual(run.hero, { ...hero, hp: hero.maxHp, incomingAttacks: 0 });
  assert.equal(run.healingCarry, 0); assert.equal(run.time, 0);
  assert.equal(run.nextHero, 1 / hero.speed); assert.equal(run.nextEnemy, 1 / initialEnemy.speed);
  assert.equal(run.state, 'battle'); assert.equal(run.secondChanceUsed, true); assert.deepEqual(run.offers, []);
});

test('вторая смерть завершает забег и новый забег снова получает один шанс', () => {
  const run = new Run('mage'); run.startFloor(); lose(run); run.revive();
  const events = lose(run);
  assert.equal(run.state, 'defeat'); assert.equal(run.hero.hp, 0);
  assert.equal(events.filter(event => event.type === 'defeat').length, 1);
  assert.equal(run.revive(), false); assert.equal(run.declineRevive(), false);
  assert.equal(new Run('mage').secondChanceUsed, false);
});

test('отказ от второго шанса необратимо переводит текущий забег в итоги', () => {
  const run = new Run('barbarian'); run.startFloor(); lose(run);
  assert.equal(run.declineRevive(), true); assert.equal(run.state, 'defeat');
  assert.equal(run.revive(), false); assert.equal(run.declineRevive(), false);
  assert.equal(run.hero.hp, 0); assert.equal(run.cleared, 0);
});

test('повтор боя с боссом сбрасывает щит, ярость, скорость и счётчики до исходных значений', () => {
  for (const floor of [10, 20, 30, 40]) {
    const run = new Run('barbarian'); run.cleared = floor - 1; run.startFloor();
    const original = { ...run.enemy };
    run.enemy.hp = 1; run.enemy.shield = 999; run.enemy.attack *= 1.2; run.enemy.speed *= 1.25;
    run.enemy.enraged = true; run.enemy.attacks = 8; run.enemy.incomingAttacks = 4;
    lose(run); assert.equal(run.revive(), true);
    assert.deepEqual(run.enemy, original); assert.equal(run.floor, floor); assert.equal(run.cleared, floor - 1);
    assert.equal(run.state, 'boss-intro'); assert.deepEqual(run.tick(10), []);
    assert.equal(run.beginBossFight(), true); assert.equal(run.state, 'battle');
  }
});

test('победа после возрождения даёт одну награду, шанс не возвращается на следующем этаже', () => {
  const run = new Run('barbarian'); run.cleared = 9; run.startFloor(); lose(run); run.revive(); run.beginBossFight();
  run.hero.attack = 9999; run.nextHero = 0.01;
  run.tick(1); assert.equal(run.cleared, 10); assert.equal(run.state, 'reward');
  assert.equal(run.offers.length, 3); assert.deepEqual(run.tick(100), []);
  run.chooseReward(run.offers[0].id); run.startFloor();
  assert.equal(run.floor, 11); assert.equal(run.secondChanceUsed, true);
  lose(run); assert.equal(run.state, 'defeat'); assert.equal(run.cleared, 10);
});

test('возрождение недоступно до смерти и после добровольного завершения', () => {
  const run = new Run('barbarian'); assert.equal(run.revive(), false);
  run.startFloor(); assert.equal(run.revive(), false); assert.equal(run.declineRevive(), false);
  run.state = 'defeat'; assert.equal(run.revive(), false);
});
