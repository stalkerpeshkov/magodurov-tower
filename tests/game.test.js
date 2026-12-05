import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, damage, seededRandom, rewardOffers } from '../src/game.js';
import { HEROES, REWARDS, FLOORS, SPECIAL_REWARDS } from '../src/data.js';

test('урон не меньше 1, округляется и учитывает защиту', () => {
  assert.equal(damage({ attack: 10 }, { defense: 3 }), 7);
  assert.equal(damage({ attack: 1 }, { defense: 99 }), 1);
  assert.equal(damage({ attack: 8.6 }, { defense: 2 }), 7);
});
test('одновременная атака героя обрабатывается первой, погибший не отвечает', () => {
  const run = new Run('barbarian', seededRandom(5));
  run.startFloor();
  run.hero.attack = 999;
  run.nextHero = run.nextEnemy = 1;
  const hp = run.hero.hp;
  const events = run.tick(10);
  assert.equal(run.enemy.hp, 0);
  assert.equal(run.hero.hp, hp);
  assert.equal(run.cleared, 1);
  assert.equal(run.state, 'reward');
  assert.equal(events.filter(e => e.type === 'hit').length, 1);
  assert.deepEqual(run.tick(100), []);
  assert.equal(run.cleared, 1);
});
test('награды уникальны и выдаются один раз; произвольная награда отклоняется', () => {
  const run = new Run('mage', seededRandom(1));
  run.startFloor(); run.hero.attack = 999; run.nextHero = 0.1; run.tick(1);
  assert.equal(new Set(run.offers.map(r => r.id)).size, 3);
  assert.equal(run.chooseReward('unknown'), false);
  const selected = run.offers[0].id;
  assert.equal(run.chooseReward(selected), true);
  assert.equal(run.chooseReward(selected), false);
  assert.equal(run.items.length, 1);
  assert.equal(run.startFloor(), true);
  assert.equal(run.floor, 2);
  assert.equal(run.startFloor(), false);
});
test('поражение не засчитывает этаж и не выдаёт награды', () => {
  const run = new Run('mage'); run.startFloor();
  run.hero.hp = 1; run.nextEnemy = 0.1; run.nextHero = 1;
  run.tick(100);
  assert.equal(run.state, 'second-chance');
  assert.equal(run.declineRevive(), true);
  assert.equal(run.state, 'defeat');
  assert.equal(run.hero.hp, 0);
  assert.equal(run.cleared, 0);
  assert.equal(run.chooseReward('potion'), false);
  assert.equal(run.startFloor(), false);
});
test('лечение ограничено максимумом; Запасное мужество увеличивает и текущие HP', () => {
  const run = new Run('barbarian');
  run.hero.hp = 150; run.state = 'reward'; run.offers = REWARDS;
  run.chooseReward('potion'); assert.equal(run.hero.hp, 160);
  run.state = 'reward'; run.offers = REWARDS; run.chooseReward('heart');
  assert.equal(run.hero.maxHp, 190); assert.equal(run.hero.hp, 190);
});
test('перезапуск сбрасывает усиления и данные героев не мутируют', () => {
  const run = new Run('mage'); run.hero.attack += 100; run.hero.hp = 1; run.items.push('axe');
  const fresh = new Run('mage');
  assert.equal(fresh.hero.attack, HEROES.mage.stats.attack);
  assert.equal(fresh.hero.hp, HEROES.mage.stats.maxHp);
  assert.equal(fresh.cleared, 0); assert.equal(fresh.items.length, 0);
});
test('одинаковый seed и разный размер шага дают одинаковый результат', () => {
  const a = new Run('barbarian', seededRandom(77));
  const b = new Run('barbarian', seededRandom(77));
  a.startFloor(); b.startFloor(); a.tick(100);
  for (let i = 0; i < 1000; i++) b.tick(0.1);
  assert.equal(a.state, b.state); assert.deepEqual(a.hero, b.hero); assert.deepEqual(a.enemy, b.enemy);
  assert.deepEqual(a.offers, b.offers);
});
test('случайный выбор достигает каждого фона и каждого противника', () => {
  const frames = new Set(), enemies = new Set();
  for (let i = 0; i < 100; i++) { const run = new Run('mage', seededRandom(i)); run.startFloor(); frames.add(run.location.frame); enemies.add(run.enemyId); }
  assert.equal(frames.size, FLOORS.length); assert.equal(enemies.size, 3);
});

test('ровно одна особая награда после каждого пятого этажа, в прочих только обычные', () => {
  const rarities = new Set(), slots = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const rng = seededRandom(seed);
    for (let floor = 1; floor <= 25; floor++) {
      const offers = rewardOffers(floor, rng);
      assert.equal(offers.length, 3);
      assert.equal(new Set(offers.map(item => item.id)).size, 3);
      const special = offers.filter(item => item.rarity);
      assert.equal(special.length, floor % 5 === 0 ? 1 : 0);
      if (special.length) { rarities.add(special[0].rarity); slots.add(offers.indexOf(special[0])); }
    }
  }
  assert.deepEqual([...rarities].sort(), ['cursed', 'legendary']);
  assert.equal(slots.size, 3);
});

test('победа на пятом этаже выдаёт особую награду, которую можно не брать', () => {
  const run = new Run('mage', seededRandom(1)); run.cleared = 4; run.startFloor();
  run.hero.attack = 999; run.nextHero = 0.01; run.tick(1);
  assert.equal(run.cleared, 5);
  assert.equal(run.offers.filter(item => item.rarity).length, 1);
  const regular = run.offers.find(item => !item.rarity);
  assert.equal(run.chooseReward(regular.id), true);
  run.startFloor(); assert.equal(run.floor, 6);
});

const takeSpecial = (run, id) => {
  run.state = 'reward'; run.offers = SPECIAL_REWARDS;
  assert.equal(run.chooseReward(id), true);
};

test('легендарные предметы применяют все положительные эффекты без цены', () => {
  const run = new Run('barbarian'); run.hero.hp = 80;
  takeSpecial(run, 'second-heart');
  assert.equal(run.hero.maxHp, 220); assert.equal(run.hero.hp, 146);
  takeSpecial(run, 'titan-axe');
  assert.equal(run.hero.attack, 29); assert.equal(run.hero.defense, 7);
  takeSpecial(run, 'archmage-boots');
  assert.equal(run.hero.attack, 34); assert.equal(run.hero.speed, 1.25);
  assert.equal(run.hero.damageTakenMultiplier, 1);
});

test('проклятый топор усиливает атаку и реально увеличивает входящий урон', () => {
  const run = new Run('barbarian');
  takeSpecial(run, 'hungry-axe');
  assert.equal(run.hero.attack, 33);
  assert.equal(damage({ attack: 15 }, run.hero), 12);
  takeSpecial(run, 'hungry-axe');
  assert.equal(run.hero.attack, 47);
  assert.ok(Math.abs(run.hero.damageTakenMultiplier - 1.44) < 1e-10);
  assert.equal(damage({ attack: 15 }, run.hero), 14);
});

test('проклятые сапоги уменьшают максимум и ограничивают HP, но не убивают', () => {
  const run = new Run('mage');
  takeSpecial(run, 'debtor-boots');
  assert.equal(run.hero.maxHp, 109); assert.equal(run.hero.hp, 109);
  assert.equal(run.hero.speed, 1.85);
  for (let i = 0; i < 40; i++) takeSpecial(run, 'debtor-boots');
  assert.ok(run.hero.hp >= 1); assert.ok(run.hero.hp <= run.hero.maxHp);
});

test('проклятая броня снижает атаку, эффекты сохраняются между этажами и сбрасываются в новом забеге', () => {
  const run = new Run('barbarian');
  takeSpecial(run, 'coward-armor');
  assert.equal(run.hero.defense, 13); assert.equal(run.hero.attack, 19 * 0.85);
  takeSpecial(run, 'hungry-axe'); run.startFloor();
  assert.equal(run.hero.defense, 13); assert.equal(run.hero.damageTakenMultiplier, 1.2);
  assert.equal(run.chooseReward('hungry-axe'), false);
  const fresh = new Run('barbarian');
  assert.equal(fresh.hero.damageTakenMultiplier, 1); assert.equal(fresh.hero.defense, 5);
});
