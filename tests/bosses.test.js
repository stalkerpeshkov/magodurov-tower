import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, damage, rewardOffers, seededRandom } from '../src/game.js';
import { BOSSES } from '../src/data.js';

function bossRun(floor = 10) {
  const run = new Run('barbarian', seededRandom(2));
  run.cleared = floor - 1; run.startFloor();
  return run;
}

test('боссы только на кратных десяти этажах и чередуются по кругу', () => {
  const order = [];
  for (let floor = 1; floor <= BOSSES.length * 20; floor++) {
    const run = bossRun(floor);
    assert.equal(run.isBoss, floor % 10 === 0);
    if (run.isBoss) { order.push(run.enemyId); assert.equal(run.location.texture, run.boss.arena); }
    else assert.equal(run.state, 'battle');
  }
  assert.deepEqual(order, [...BOSSES, ...BOSSES].map((boss, index) => index === 4 ? 'boss-vaitran' : index === 5 ? 'boss-baby-wolf' : index === 6 ? 'boss-vice-city-duo' : boss.id));
  assert.ok(bossRun(50).enemy.maxHp > bossRun(10).enemy.maxHp);
});

test('предупреждение о боссе останавливает симуляцию до явного начала', () => {
  const run = bossRun();
  assert.equal(run.state, 'boss-intro');
  const hp = run.hero.hp;
  assert.deepEqual(run.tick(100), []);
  assert.equal(run.time, 0); assert.equal(run.hero.hp, hp);
  assert.equal(run.beginBossFight(), true);
  assert.equal(run.beginBossFight(), false);
  assert.ok(run.tick(2).length);
});

test('каждый третий удар Барона усилен, остальные обычные', () => {
  const run = bossRun(10); run.beginBossFight();
  run.nextHero = 100; run.nextEnemy = 1; run.enemy.speed = 1;
  const base = damage(run.enemy, run.hero);
  const hits = run.tick(3).filter(event => event.type === 'hit');
  assert.deepEqual(hits.map(event => event.damage), [base, base, Math.round(base * 1.6)]);
  assert.deepEqual(hits.map(event => event.heavy), [false, false, true]);
});

test('щит Гриба появляется после третьей атаки и поглощает урон', () => {
  const run = bossRun(20); run.beginBossFight(); run.hero.hp = 999;
  run.nextHero = 100; run.nextEnemy = 1; run.enemy.speed = 1;
  const events = run.tick(3);
  assert.equal(events.filter(event => event.type === 'shield').length, 1);
  assert.equal(run.enemy.shield, Math.ceil(run.enemy.maxHp * 0.1));
  run.enemy.shield = 10; run.enemy.defense = 0; run.hero.attack = 15;
  run.nextHero = 4; run.nextEnemy = 100;
  const hp = run.enemy.hp;
  const hit = run.tick(1).find(event => event.type === 'hit');
  assert.equal(hit.absorbed, 10); assert.equal(hit.damage, 5);
  assert.equal(run.enemy.hp, hp - 5); assert.equal(run.enemy.shield, 0);
});

test('полное поглощение щитом не уменьшает HP и не считается победой', () => {
  const run = bossRun(20); run.beginBossFight();
  run.enemy.shield = 100; run.nextHero = 0.1; run.nextEnemy = 100;
  const hp = run.enemy.hp;
  const hit = run.tick(0.1).find(event => event.type === 'hit');
  assert.equal(hit.damage, 0); assert.ok(hit.absorbed > 0);
  assert.equal(run.enemy.hp, hp); assert.equal(run.state, 'battle');
});

test('ярость Аудитора срабатывает один раз и ускоряет уже ожидающую атаку', () => {
  const run = bossRun(30); run.beginBossFight();
  run.enemy.maxHp = 200; run.enemy.hp = 101; run.enemy.defense = 1; run.hero.attack = 11;
  run.nextHero = 1; run.nextEnemy = 2;
  const attack = run.enemy.attack, speed = run.enemy.speed;
  const first = run.tick(1);
  assert.equal(first.filter(event => event.type === 'rage').length, 1);
  assert.equal(run.enemy.attack, attack * 1.2); assert.equal(run.enemy.speed, speed * 1.25);
  assert.equal(run.nextEnemy, 1.8);
  run.hero.hp = 9999;
  const rest = run.tick(3);
  assert.equal(rest.filter(event => event.type === 'rage').length, 0);
  assert.equal(run.enemy.attack, attack * 1.2);
});

test('после победы над боссом ровно одна легендарная карточка; поражение ничего не выдаёт', () => {
  for (let seed = 0; seed < 40; seed++) for (const floor of [10, 20, 30, 40]) {
    const offers = rewardOffers(floor, seededRandom(seed));
    assert.equal(offers.length, 3);
    assert.equal(offers.filter(item => item.rarity === 'legendary').length, 1);
    assert.equal(offers.filter(item => item.rarity === 'cursed').length, 0);
  }
  const win = bossRun(); win.beginBossFight(); win.hero.attack = 9999; win.nextHero = 0.1;
  win.tick(1); assert.equal(win.cleared, 10); assert.equal(win.state, 'reward');
  assert.equal(win.offers.filter(item => item.rarity === 'legendary').length, 1);
  win.chooseReward(win.offers[0].id); win.startFloor();
  assert.equal(win.floor, 11); assert.equal(win.boss, null); assert.equal(win.enemy.shield, 0);
  const loss = bossRun(); loss.beginBossFight(); loss.hero.hp = 1; loss.nextEnemy = 0.1;
  loss.tick(2); assert.equal(loss.cleared, 9); assert.equal(loss.state, 'second-chance'); assert.deepEqual(loss.offers, []);
  loss.declineRevive(); assert.equal(loss.state, 'defeat');
});

test('ХОД КОТАМИ игнорирует ровно пятый и десятый удары героя', () => {
  const run = bossRun(40); run.beginBossFight();
  assert.equal(run.enemyName, 'ХОД КОТАМИ');
  run.enemy.hp = run.enemy.maxHp = 10000;
  run.enemy.defense = 0; run.hero.attack = 10; run.hero.speed = 1;
  run.nextHero = 1; run.nextEnemy = 100;
  const hits = run.tick(11).filter(event => event.type === 'hit');
  assert.deepEqual(hits.map(event => event.dodged), [false, false, false, false, true, false, false, false, false, true, false]);
  assert.equal(hits[4].damage, 0); assert.equal(hits[9].damage, 0);
  assert.equal(run.enemy.hp, 9910); assert.equal(run.enemy.incomingAttacks, 11);
});

test('счётчик уворотов не растёт от атак босса и сбрасывается на следующем этаже', () => {
  const run = bossRun(40); run.beginBossFight(); run.hero.hp = 10000;
  run.nextHero = 100; run.nextEnemy = 1; run.enemy.speed = 1;
  run.tick(4); assert.equal(run.enemy.incomingAttacks, 0);
  assert.equal(run.enemy.attacks, 4);
  run.enemy.incomingAttacks = 4; run.enemy.hp = 1; run.enemy.defense = 0; run.hero.attack = 100; run.hero.speed = 1;
  run.nextHero = 5; run.nextEnemy = 100;
  const fifth = run.tick(1).find(event => event.type === 'hit');
  assert.equal(fifth.dodged, true); assert.equal(run.enemy.hp, 1); assert.equal(run.state, 'battle');
  run.tick(1); assert.equal(run.state, 'reward'); assert.equal(run.cleared, 40);
  assert.equal(run.offers.filter(item => item.rarity === 'legendary').length, 1);
  run.chooseReward(run.offers[0].id); run.startFloor();
  assert.equal(run.floor, 41); assert.equal(run.enemy.incomingAttacks, 0); assert.equal(run.boss, null);
});
