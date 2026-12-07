import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';
import { rewardHealth } from '../src/reward-ui.js';

function win(floor, hero = 'barbarian', hp = 20, maxHp = 160) {
  const r = new Run(hero, seededRandom(42)); r.cleared = floor - 1; r.startFloor();
  if (r.isBoss) r.beginBossFight();
  r.hero.hp = hp; r.hero.maxHp = maxHp; r.hero.lifeStealRate = 0;
  r.hero.attack = 999999; r.enemy.hp = 1; r.nextHero = .01; r.nextEnemy = 100;
  r.tick(1); return r;
}

test('Победа над любым боссом лечит 25% максимума до выбора награды', () => {
  for (const floor of [10, 20, 30, 40, 60, 100, 650]) {
    const r = win(floor);
    assert.equal(r.state, 'reward'); assert.equal(r.hero.hp, 60); assert.equal(r.bossHealing, 40);
    assert.equal(r.offers.filter(i => i.rarity === 'legendary').length, 1);
    const version = r.rewardVersion;
    assert.equal(r.completeFloor(), false, 'Повторное завершение не лечит снова');
    r.rerollRewards(version); r.rerollRewards();
    assert.equal(r.hero.hp, 60); assert.equal(r.bossHealing, 40); assert.equal(r.cleared, floor);
  }
});

test('Лечение после босса округляется, ограничено максимумом и не разгоняет Леди Лайк', () => {
  for (const [hp, maxHp, expected] of [[1, 603, 152], [590, 603, 603], [603, 603, 603]]) {
    const r = win(60, 'succubus', hp, maxHp);
    assert.equal(r.hero.hp, expected); assert.equal(r.hero.maxHp, maxHp);
    assert.equal(r.lifeStealGrowth, 0); assert.deepEqual(r.itemHealing, {});
    assert.match(rewardHealth(r), new RegExp(`После босса: \\+${expected - hp} HP`));
  }
});

test('Обычный этаж и пропущенный свитком босс не лечат; на следующем этаже сообщение сбрасывается', () => {
  assert.equal(win(9).hero.hp, 20);
  const r = new Run('barbarian'); r.cleared = 9; r.state = 'reward'; r.hero.hp = 20;
  r.offers = [REWARD_BY_ID['fate-scroll']]; r.chooseReward('fate-scroll');
  assert.equal(r.cleared, 10); assert.equal(r.hero.hp, 20); assert.equal(r.bossHealing, 0);
  assert.ok(!rewardHealth(r).includes('После босса:'));
  const healed = win(10); healed.chooseReward(healed.offers.find(i => i.id !== 'fate-scroll').id); healed.startFloor();
  assert.equal(healed.bossHealing, 0);
});

test('Повтор боя после второго шанса лечит только после победы, проигрыш не даёт лечения', () => {
  const r = new Run('barbarian'); r.cleared = 9; r.startFloor(); r.beginBossFight();
  r.hero.hp = 1; r.nextHero = 100; r.nextEnemy = .01; r.tick(1);
  assert.equal(r.state, 'second-chance'); assert.equal(r.hero.hp, 0); assert.equal(r.bossHealing, 0);
  r.revive(); r.beginBossFight(); r.hero.hp = 50; r.hero.attack = 999999; r.enemy.hp = 1;
  r.nextHero = .01; r.nextEnemy = 100; r.tick(1);
  assert.equal(r.hero.hp, 90); assert.equal(r.bossHealing, 40);
});

test('Полоса HP показывает точные числа, уровень опасности и актуальный максимум', () => {
  const r = new Run('archer');
  for (const [hp, level] of [[126, 'healthy'], [72, 'medium'], [36, 'low']]) {
    r.hero.hp = hp;
    const markup = rewardHealth(r);
    assert.match(markup, new RegExp(`health-${level}`));
    assert.match(markup, new RegExp(`aria-valuenow="${hp}"`));
    assert.match(markup, /aria-valuemax="144"/);
    assert.match(markup, new RegExp(`${hp} / 144 HP`));
  }
});
