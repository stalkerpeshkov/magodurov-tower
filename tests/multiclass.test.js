import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, rewardOffers, rewardEligible, seededRandom, damage, armorDamageBonus } from '../src/game.js';
import { HEROES, REWARDS, REWARD_BY_ID } from '../src/data.js';
import { inventoryScreen } from '../src/inventory.js';
const book = REWARD_BY_ID['safety-textbook'];
const classItems = REWARDS.filter(item => item.heroes);
function grant(run, item = book) { run.state = 'reward'; run.offers = [item]; return run.chooseReward(item.id); }

test('Учебник ОБЖ выпадает всем героям и открывает только доступ, не выдавая чужие эффекты', () => {
  for (const heroId of Object.keys(HEROES)) {
    const run = new Run(heroId); const stats = {...run.hero};
    let found = false;
    for (let seed = 0; seed < 300; seed++) if (rewardOffers(15, seededRandom(seed), [], heroId).includes(book)) found = true;
    assert.ok(found); assert.ok(grant(run));
    assert.deepEqual(run.hero, stats); assert.equal(run.heroId, heroId);
    assert.deepEqual(run.items, [book.id]);
    for (const item of classItems) assert.ok(rewardEligible(item, heroId, run.items));
  }
});

test('без книги ограничения классов сохраняются, с книгой все классовые карты реально попадают в награды', () => {
  for (const heroId of Object.keys(HEROES)) {
    for (const item of classItems) assert.equal(rewardEligible(item, heroId), item.heroes.includes(heroId));
    const seen = new Set();
    for (let seed = 0; seed < 600; seed++) for (const floor of [1, 5, 10]) {
      const cards = rewardOffers(floor, seededRandom(seed), [book.id], heroId);
      assert.equal(new Set(cards.map(c => c.id)).size, 3);
      assert.ok(!cards.includes(book));
      if (floor % 5 === 0) assert.equal(cards.filter(c => c.rarity).length, 1);
      cards.forEach(c => seen.add(c.id));
    }
    for (const item of classItems) assert.ok(seen.has(item.id));
  }
});

test('книга и классовые предметы не повторяются; чужую карту можно выбрать только после книги', () => {
  const run = new Run('barbarian'); const laser = REWARD_BY_ID['laser-designator'];
  assert.equal(grant(run, laser), false); assert.ok(grant(run));
  assert.equal(grant(run), false); assert.ok(grant(run, laser)); assert.equal(grant(run, laser), false);
  for (let seed = 0; seed < 100; seed++) assert.ok(!rewardOffers(1, seededRandom(seed), run.items, run.heroId).includes(laser));
  assert.equal(run.hero.criticalEvery, 3);
});

test('все три классовых эффекта совместимы у каждого героя: броня, порча и крит ×3', () => {
  for (const heroId of Object.keys(HEROES)) {
    const run = new Run(heroId); grant(run);
    for (const item of classItems) assert.ok(grant(run, item));
    run.startFloor(); run.enemy.hp = run.enemy.maxHp = 10000;
    run.hero.hp = run.hero.maxHp = 10000;
    assert.equal(armorDamageBonus(run.hero), run.hero.defense / 2);
    assert.equal(run.enemy.damageMultiplier, .75); assert.ok(run.enemy.weakened);
    const normal = damage(run.hero, run.enemy); const events = [];
    for (let n = 0; n < 3; n++) run.strike(true, events);
    assert.deepEqual(events.filter(e => e.type === 'hit').map(e => e.damage), [normal, normal, normal * 3]);
    const before = run.hero.hp; const expected = damage(run.enemy, run.hero);
    run.strike(false, []); assert.equal(run.hero.hp, before - expected);
  }
});

test('мультикласс сохраняется после второго шанса и на следующих этажах, сбрасывается в новом забеге', () => {
  const run = new Run('mage', seededRandom(42)); grant(run); run.startFloor();
  run.state = 'second-chance'; run.hero.hp = 0; assert.ok(run.revive());
  assert.ok(rewardEligible(REWARD_BY_ID['offensive-shield'], run.heroId, run.items));
  run.rng = seededRandom(123); run.completeFloor();
  assert.deepEqual(run.offers, rewardOffers(run.cleared, seededRandom(123), run.items, run.heroId));
  grant(run, REWARD_BY_ID.armor); run.startFloor();
  assert.ok(rewardEligible(REWARD_BY_ID['laser-designator'], run.heroId, run.items));
  const fresh = new Run('mage');
  assert.equal(rewardEligible(REWARD_BY_ID['offensive-shield'], fresh.heroId, fresh.items), false);
});

test('инвентарь объясняет мультикласс и не показывает NaN для книги без числовых эффектов', () => {
  const run = new Run('archer'); grant(run);
  const html = inventoryScreen(run, () => '');
  assert.match(html, /Все классовые предметы доступны/); assert.match(html, /не выдаются автоматически/);
  assert.ok(!html.includes('NaN')); assert.ok(!html.includes('undefined'));
});
