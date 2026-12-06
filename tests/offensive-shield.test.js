import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom, rewardOffers, damage, armorDamageBonus } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';
import { inventoryScreen, stackDescription } from '../src/inventory.js';
import { rewardDescription } from '../src/reward-description.js';

const shield = REWARD_BY_ID['offensive-shield'];
function grant(run, id = shield.id) {
  run.state = 'reward'; run.offers = [REWARD_BY_ID[id]];
  return run.chooseReward(id);
}

test('Наступательный щит доступен только Варвару и только один раз', () => {
  for (const hero of ['barbarian', 'mage', 'archer']) {
    let found = false;
    for (let seed = 0; seed < 500; seed++) {
      for (const floor of [1, 5, 10]) {
        const offers = rewardOffers(floor, seededRandom(seed), [], hero);
        assert.equal(new Set(offers.map(item => item.id)).size, 3);
        if (offers.includes(shield)) found = true;
        assert.ok(!rewardOffers(floor, seededRandom(seed), [shield.id], hero).includes(shield));
      }
    }
    assert.equal(found, hero === 'barbarian');
    const run = new Run(hero); assert.equal(grant(run), hero === 'barbarian');
    if (hero === 'barbarian') assert.equal(grant(run), false);
  }
});

test('бонус равен половине текущей защиты и растёт от брони, Фоли и Щита Паладина', () => {
  const run = new Run('barbarian'); const attack = run.hero.attack;
  assert.ok(grant(run)); assert.equal(armorDamageBonus(run.hero), 2.5);
  grant(run, 'armor'); assert.equal(armorDamageBonus(run.hero), 3.5);
  grant(run, 'folya-blessing'); assert.equal(armorDamageBonus(run.hero), 13.5);
  grant(run, 'paladin-shield'); assert.equal(armorDamageBonus(run.hero), (27 * 1.15 + 4) * .5);
  assert.equal(run.hero.attack, attack);
  assert.equal(run.hero.defense, 27 * 1.15 + 4);
});

test('щит не обходит броню врага; дробный бонус округляется только вместе с уроном', () => {
  const run = new Run('barbarian'); grant(run);
  const foe = { defense: 2 };
  assert.equal(damage(run.hero, foe), 20); // round(19 + 2.5 − 2)
  assert.equal(damage({ ...run.hero, defense: 0 }, foe), 17);
  assert.equal(damage(run.hero, { defense: 100 }), 3);
  run.hero.damageMultiplier = 1.2;
  assert.equal(damage(run.hero, foe), 23); // round(19.5 × 1.2)
  assert.equal(armorDamageBonus({ attack: 10 }), 0);
});

test('мультикаст, вампиризм и щиты босса используют итоговый урон от брони', () => {
  const run = new Run('barbarian'); grant(run); grant(run, 'strange-device'); grant(run, 'counts-gift');
  run.startFloor(); run.hero.defense = 20; run.hero.hp = 50;
  run.enemy.defense = 0; run.enemy.hp = run.enemy.maxHp = 1000;
  run.nextEnemy = 100; const events = run.tick(run.nextHero);
  assert.deepEqual(events.filter(e => e.type === 'hit').map(e => e.damage), [29, 15]);
  assert.equal(run.hero.hp, 54); assert.equal(run.hero.defense, 20);
  run.enemy.shield = 100;
  const blocked = []; run.strike(true, blocked);
  assert.equal(blocked[0].damage, 0); assert.equal(blocked[0].absorbed, 29);
  assert.equal(run.hero.hp, 54);
});

test('бонус сохраняется при возрождении и переходе этажа, новый забег без бонуса', () => {
  const run = new Run('barbarian'); grant(run); run.startFloor();
  run.state = 'second-chance'; run.hero.hp = 0; assert.ok(run.revive());
  assert.equal(armorDamageBonus(run.hero), 2.5);
  run.completeFloor(); grant(run, 'armor'); run.startFloor();
  assert.equal(armorDamageBonus(run.hero), 3.5);
  const clean = new Run('barbarian'); assert.equal(armorDamageBonus(clean.hero), 0);
});

test('карточка и инвентарь показывают актуальный бонус от защиты', () => {
  const run = new Run('barbarian');
  assert.match(rewardDescription(shield, run.hero, []), /сейчас \+2,5/);
  grant(run); grant(run, 'folya-blessing');
  assert.match(inventoryScreen(run, () => ''), /\+12,5 за удар/);
  assert.match(stackDescription(shield, 1).join(' '), /50% текущей защиты/);
  assert.ok(!inventoryScreen(run, () => '').includes('NaN'));
});
