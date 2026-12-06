import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';

function rewardRun(floor = 1, rng = seededRandom(42), hero = 'barbarian') {
  const run = new Run(hero, rng);
  run.cleared = floor - 1;
  run.startFloor();
  run.completeFloor();
  return run;
}
const ids = run => run.offers.map(item => item.id).sort();

test('Два рэролла на забег: расход, сохранение между этажами и новый забег', () => {
  const run = rewardRun();
  assert.equal(run.rerollsRemaining, 2);
  assert.ok(run.rerollRewards());
  assert.equal(run.rerollsRemaining, 1);
  assert.ok(run.chooseReward(run.offers.find(item => !item.skipFloor).id));
  run.startFloor(); run.completeFloor();
  assert.equal(run.rerollsRemaining, 1);
  assert.ok(run.rerollRewards());
  assert.equal(run.rerollsRemaining, 0);
  const offers = ids(run), version = run.rewardVersion;
  assert.equal(run.rerollRewards(), false);
  assert.deepEqual(ids(run), offers);
  assert.equal(run.rewardVersion, version);
  assert.equal(new Run('mage').rerollsRemaining, 2);
});

test('Рэролл не лечит, не выдаёт предмет, не меняет этаж или бой', () => {
  const run = rewardRun(5);
  run.hero.hp -= 25;
  const before = JSON.stringify([run.hero, run.enemy, run.items, run.itemHealing, run.cleared, run.floor, run.time, run.healingCarry]);
  run.rerollRewards();
  assert.equal(JSON.stringify([run.hero, run.enemy, run.items, run.itemHealing, run.cleared, run.floor, run.time, run.healingCarry]), before);
  assert.equal(run.state, 'reward');
});

test('Запрещены рэроллы вне наград и устаревшие выборы/двойные запросы', () => {
  const run = new Run('barbarian');
  assert.equal(run.rerollRewards(), false);
  run.startFloor();
  assert.equal(run.rerollRewards(), false);
  run.completeFloor();
  const version = run.rewardVersion;
  assert.ok(run.rerollRewards(version));
  assert.equal(run.rerollRewards(version), false);
  assert.equal(run.rerollsRemaining, 1);
  assert.equal(run.chooseReward(run.offers[0].id, version), false);
  assert.ok(run.chooseReward(run.offers.find(item => !item.skipFloor).id, run.rewardVersion));
  assert.equal(run.rerollRewards(), false);
});

test('Каждый набор отличается даже при постоянном RNG, внутри три разных предмета', () => {
  for (const floor of [1, 5, 10]) {
    const run = rewardRun(floor, () => 0);
    for (let attempt = 0; attempt < 2; attempt++) {
      const previous = ids(run);
      assert.ok(run.rerollRewards());
      assert.equal(new Set(ids(run)).size, 3);
      assert.notDeepEqual(ids(run), previous);
    }
  }
});

test('На пятых этажах сохраняется тип особой карточки; после босса — легендарная', () => {
  const seen = new Set();
  for (const hero of ['barbarian', 'mage', 'archer']) for (const floor of [1, 5, 10, 15, 20]) for (let seed = 1; seed <= 50; seed++) {
    const run = rewardRun(floor, seededRandom(seed), hero);
    const rarity = run.offers.find(item => item.rarity)?.rarity;
    if (rarity) seen.add(rarity);
    for (let attempt = 0; attempt < 2; attempt++) {
      const previous = ids(run);
      assert.ok(run.rerollRewards());
      assert.equal(new Set(ids(run)).size, 3);
      assert.notDeepEqual(ids(run), previous);
      assert.deepEqual(run.offers.filter(item => item.rarity).map(item => item.rarity), rarity ? [rarity] : []);
      if (floor % 10 === 0) assert.equal(rarity, 'legendary');
      for (const item of run.offers) assert.ok(!item.heroes || item.heroes.includes(hero));
    }
  }
  assert.deepEqual([...seen].sort(), ['cursed', 'legendary']);
});

test('Лимиты копий и мультикласс учитываются при каждом рэролле', () => {
  const seenForeign = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const run = new Run('barbarian', seededRandom(seed));
    run.items = ['safety-textbook', 'folya-blessing', 'strange-device', ...Array(6).fill('counts-gift')];
    run.cleared = 4; run.startFloor(); run.completeFloor();
    for (let attempt = 0; attempt < 2; attempt++) {
      assert.ok(run.rerollRewards());
      for (const item of run.offers) {
        assert.ok(!['folya-blessing', 'strange-device', 'counts-gift', 'safety-textbook'].includes(item.id));
        if (item.heroes && !item.heroes.includes('barbarian')) seenForeign.add(item.id);
      }
    }
  }
  assert.ok(seenForeign.has('bowel-curse'));
  assert.ok(seenForeign.has('laser-designator'));
});

test('Обман смерти и свиток пропуска этажа не возвращают потраченные попытки', () => {
  const run = rewardRun();
  run.rerollRewards();
  run.chooseReward(run.offers.find(item => !item.skipFloor).id);
  run.startFloor(); run.state = 'second-chance';
  assert.ok(run.revive());
  assert.equal(run.rerollsRemaining, 1);
  run.completeFloor();
  run.offers = [REWARD_BY_ID['fate-scroll']];
  assert.ok(run.chooseReward('fate-scroll'));
  assert.equal(run.state, 'reward');
  assert.equal(run.skippedFloor, true);
  assert.equal(run.rerollsRemaining, 1);
  assert.ok(run.rerollRewards());
  assert.equal(run.rerollsRemaining, 0);
  assert.equal(run.skippedFloor, true);
});
