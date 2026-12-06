import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES, REWARD_BY_ID } from '../src/data.js';
import { Run, rewardOffers, seededRandom } from '../src/game.js';
import { rewardDescription } from '../src/reward-description.js';
import { inventoryMarkup, stackDescription } from '../src/inventory.js';

const ids = ['argument-fork', 'confidence-pot', 'hustle-socks', 'health-certificate', 'suspicious-broth'];
function take(run, id) {
  run.state = 'reward'; run.offers = [REWARD_BY_ID[id]];
  assert.equal(run.chooseReward(id), true);
  assert.equal(run.chooseReward(id), false, 'Один выбор не применяется повторно');
}

test('Новые обычные предметы доступны всем с первого этажа, не занимая особую карточку', () => {
  for (const hero of Object.keys(HEROES)) {
    const seen = new Set();
    for (let seed = 0; seed < 300; seed++) {
      const offers = rewardOffers(1, seededRandom(seed), [], hero);
      offers.forEach(item => { if (ids.includes(item.id)) seen.add(item.id); });
      for (const floor of [5, 10, 20]) {
        const milestone = rewardOffers(floor, seededRandom(seed), [], hero);
        assert.equal(milestone.filter(item => item.rarity).length, 1);
        assert.equal(new Set(milestone.map(item => item.id)).size, 3);
        if (floor % 10 === 0) assert.equal(milestone.find(item => item.rarity).rarity, 'legendary');
      }
    }
    assert.deepEqual([...seen].sort(), [...ids].sort());
  }
});

test('Повторы обычных бонусов складываются; прибавка HP сохраняет недостающее здоровье', () => {
  const run = new Run('barbarian'); run.hero.hp = 40;
  for (let n = 0; n < 2; n++) for (const id of ids.slice(0, 4)) take(run, id);
  assert.equal(run.hero.maxHp, 202);
  assert.equal(run.hero.hp, 82);
  assert.equal(run.hero.attack, 23);
  assert.equal(run.hero.defense, 7);
  assert.ok(Math.abs(run.hero.speed - 1) < 1e-10);
  assert.equal(inventoryMarkup(run.items, () => '').match(/КОПИЙ: 2/g).length, 4);
});

test('Бульон масштабируется, округляется, ограничен недостающим HP и не усиливает Жажду внимания', () => {
  for (const [maxHp, amount] of [[120, 24], [160, 32], [603, 121]]) {
    const run = new Run('succubus'); run.hero.maxHp = maxHp; run.hero.hp = 1;
    assert.match(rewardDescription(REWARD_BY_ID['suspicious-broth'], run.hero, []), new RegExp(`лечение ${amount} HP`));
    take(run, 'suspicious-broth');
    assert.equal(run.hero.hp, amount + 1); assert.equal(run.hero.maxHp, maxHp);
    run.hero.hp = maxHp - 3; take(run, 'suspicious-broth'); take(run, 'suspicious-broth');
    assert.equal(run.hero.hp, maxHp); assert.equal(run.hero.maxHp, maxHp);
    assert.equal(run.lifeStealGrowth, 0);
    assert.equal(run.itemHealing['suspicious-broth'], amount + 3);
    const detail = stackDescription(REWARD_BY_ID['suspicious-broth'], 3, amount + 3).join(' ');
    assert.match(detail, new RegExp(`Всего восстановлено: ${amount + 3} HP`));
    assert.ok(!/минимум 0|undefined|NaN/.test(detail));
  }
});
