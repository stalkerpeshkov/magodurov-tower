import test from 'node:test';
import assert from 'node:assert/strict';
import { Run } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';
import { rewardDescription } from '../src/reward-description.js';
import { stackDescription } from '../src/inventory.js';

function take(run, id) {
  run.state = 'reward'; run.offers = [REWARD_BY_ID[id]];
  assert.equal(run.chooseReward(id), true);
}

test('лечение сохраняет минимум в начале, растёт от HP и округляется до целого', () => {
  for (const [maxHp, potion, feast] of [[160, 45, 75], [600, 120, 180], [603, 121, 181]]) {
    for (const [id, amount] of [['potion', potion], ['feast', feast]]) {
      const run = new Run('barbarian'); run.hero.maxHp = maxHp; run.hero.hp = 1;
      assert.match(rewardDescription(REWARD_BY_ID[id], run.hero, []), new RegExp(`лечение ${amount} HP`));
      take(run, id);
      assert.equal(run.hero.hp, amount + 1);
      assert.equal(run.itemHealing[id], amount);
    }
  }
});

test('Сердце титана лечит от нового максимума после +60, включая повторы', () => {
  const run = new Run('barbarian'); run.hero.maxHp = 600; run.hero.hp = 1;
  assert.match(rewardDescription(REWARD_BY_ID['second-heart'], run.hero, []), /лечение 198 HP/);
  take(run, 'second-heart');
  assert.equal(run.hero.maxHp, 660); assert.equal(run.hero.hp, 199);
  take(run, 'second-heart');
  assert.equal(run.hero.maxHp, 720); assert.equal(run.hero.hp, 415);
  assert.equal(run.itemHealing['second-heart'], 414);
  const mage = new Run('mage'); mage.hero.hp = 1; take(mage, 'second-heart');
  assert.equal(mage.hero.hp, 61, 'Минимальное лечение Сердца — 60');
});

test('лечение ограничено недостающим HP, история учитывает реальные значения и не пересчитывается', () => {
  const run = new Run('barbarian'); run.hero.hp = 150;
  take(run, 'potion'); assert.equal(run.hero.hp, 160);
  take(run, 'potion'); assert.equal(run.itemHealing.potion, 10);
  run.hero.maxHp = 600; run.hero.hp = 100;
  take(run, 'potion'); assert.equal(run.itemHealing.potion, 130);
  assert.match(stackDescription(REWARD_BY_ID.potion, 3, run.itemHealing.potion)[0], /Всего восстановлено: 130 HP/);
  const before = run.hero.hp;
  assert.equal(run.chooseReward('potion'), false); assert.equal(run.hero.hp, before);
  assert.deepEqual(new Run('barbarian').itemHealing, {});
});

test('процент лечения учитывает уменьшение максимума от проклятия', () => {
  const run = new Run('barbarian'); run.hero.maxHp = 600; run.hero.hp = 1;
  take(run, 'debtor-boots'); assert.equal(run.hero.maxHp, 510);
  take(run, 'potion'); assert.equal(run.hero.hp, 103);
  assert.match(rewardDescription(REWARD_BY_ID.feast, run.hero, run.items), /лечение 153 HP/);
});
