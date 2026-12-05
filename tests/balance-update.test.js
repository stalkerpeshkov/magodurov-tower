import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, rewardOffers, seededRandom } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';
import { rewardDescription } from '../src/reward-description.js';
import { stackDescription, inventoryDetails } from '../src/inventory.js';

function take(run, id) { run.state = 'reward'; run.offers = [REWARD_BY_ID[id]]; return run.chooseReward(id); }

test('Фоля даёт +20 один раз; повторная выдача и выпадение запрещены', () => {
  const run = new Run('barbarian');
  for (let n = 1; n <= 1; n++) { assert.ok(take(run, 'folya-blessing')); assert.equal(run.hero.defense, 5 + 20 * n); }
  const before = { ...run.hero };
  assert.equal(take(run, 'folya-blessing'), false);
  assert.deepEqual(run.hero, before); assert.equal(run.items.length, 1);
  assert.deepEqual(stackDescription(REWARD_BY_ID['folya-blessing'], 1), ['Защита: +20']);
  assert.match(inventoryDetails(run.items, 'folya-blessing', () => ''), /КОПИЙ: 1 \/ 1/);
  for (const floor of [5, 10, 15, 20, 50]) {
    let found = false;
    for (let seed = 0; seed < 500; seed++) {
      const capped = rewardOffers(floor, seededRandom(seed), ['folya-blessing']);
      assert.equal(capped.some(item => item.id === 'folya-blessing'), false);
      found ||= rewardOffers(floor, seededRandom(seed), []).some(item => item.id === 'folya-blessing');
    }
    assert.ok(found, `Первая Фоля должна оставаться доступной после этажа ${floor}`);
  }
});

test('Маг стартует с 128 HP и 3 защиты; зелье даёт защиту даже при полном HP', () => {
  const run = new Run('mage'); assert.equal(run.hero.hp, 128); assert.equal(run.hero.defense, 3);
  assert.ok(take(run, 'potion')); assert.equal(run.hero.hp, 128); assert.equal(run.hero.defense, 4);
  run.hero.hp = 1; assert.ok(take(run, 'potion'));
  assert.equal(run.hero.hp, 46); assert.equal(run.hero.defense, 5);
  assert.match(rewardDescription(REWARD_BY_ID.potion, run.hero, run.items), /; \+1 к защите/);
});

test('Запасное мужество сразу прибавляет 30 текущих HP и не лечит дополнительно', () => {
  const run = new Run('mage'); run.hero.hp = 40;
  assert.ok(take(run, 'heart')); assert.equal(run.hero.maxHp, 158); assert.equal(run.hero.hp, 70);
  assert.ok(take(run, 'heart')); assert.equal(run.hero.maxHp, 188); assert.equal(run.hero.hp, 100);
});

test('Щит Паладина сохраняет порядок процентного и плоского бонусов между копиями', () => {
  const run = new Run('mage');
  take(run, 'paladin-shield'); assert.ok(Math.abs(run.hero.defense - 7.45) < 1e-9);
  take(run, 'armor'); take(run, 'paladin-shield');
  assert.ok(Math.abs(run.hero.defense - 14.8675) < 1e-9);
  assert.match(stackDescription(REWARD_BY_ID['paladin-shield'], 2)[0], /Применено 2 раз/);
});
