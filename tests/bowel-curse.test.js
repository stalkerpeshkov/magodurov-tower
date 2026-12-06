import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom, rewardOffers, damage } from '../src/game.js';
import { REWARD_BY_ID, BOSSES } from '../src/data.js';
import { stackDescription, inventoryScreen } from '../src/inventory.js';

const curse = REWARD_BY_ID['bowel-curse'];
function grant(run, item = curse) {
  run.state = 'reward'; run.offers = [item];
  return run.chooseReward(item.id);
}

test('порча выпадает только Магу; обычные и особые выборы сохраняют три разные карты', () => {
  for (const hero of ['barbarian', 'mage', 'archer']) {
    let found = 0;
    for (let seed = 0; seed < 1000; seed++) {
      for (const floor of [1, 5, 10]) {
        const offers = rewardOffers(floor, seededRandom(seed), [], hero);
        assert.equal(new Set(offers.map(item => item.id)).size, 3);
        if (offers.includes(curse)) found++;
        if (floor % 5 === 0) assert.equal(offers.filter(item => item.rarity).length, 1);
      }
    }
    assert.equal(found > 0, hero === 'mage');
    const run = new Run(hero);
    assert.equal(grant(run), hero === 'mage');
  }
});

test('порча уникальна: повтор исключён из пула и отклоняется даже в подставленной карточке', () => {
  const run = new Run('mage'); assert.ok(grant(run));
  assert.equal(run.hero.enemyDamageMultiplier, .75);
  assert.equal(grant(run), false);
  assert.deepEqual(run.items, ['bowel-curse']);
  for (let seed = 0; seed < 500; seed++) {
    assert.ok(!rewardOffers(1, seededRandom(seed), run.items, 'mage').includes(curse));
  }
});

test('порча уменьшает урон после защиты и сочетается с проклятой ценой, минимум один HP', () => {
  const run = new Run('mage'); grant(run); run.startFloor();
  run.enemy.attack = 43; run.hero.defense = 3; run.hero.hp = 100;
  const events = []; run.strike(false, events);
  assert.equal(events[0].damage, 30); assert.equal(run.hero.hp, 70);
  run.hero.damageTakenMultiplier = 1.2;
  assert.equal(damage(run.enemy, run.hero), 36);
  run.hero.defense = 100; assert.equal(damage(run.enemy, run.hero), 6);
  assert.equal(run.enemy.weakened, true);
});

test('порча действует на каждого босса, включая усиленные удары и ярость', () => {
  for (let i = 0; i < BOSSES.length; i++) {
    const run = new Run('mage'); grant(run); run.cleared = i * 10 + 9;
    run.startFloor(); run.beginBossFight();
    run.hero.hp = run.hero.maxHp = 10000;
    assert.equal(run.enemy.damageMultiplier, .75);
    if (run.boss.skill === 'audit-rage') {
      run.enemy.hp = Math.ceil(run.enemy.maxHp / 2); run.strike(true, []);
      assert.ok(run.enemy.enraged); assert.equal(run.enemy.damageMultiplier, .75);
    }
    for (let hit = 1; hit <= 3; hit++) {
      const events = []; const expected = damage(run.enemy, run.hero);
      run.strike(false, events);
      assert.equal(events[0].damage, hit === 3 && run.boss.skill === 'heavy-strike' ? Math.round(expected * 1.6) : expected);
    }
  }
});

test('порча сохраняется при возрождении и на следующих этажах, новый забег чистый', () => {
  const run = new Run('mage'); grant(run); run.startFloor();
  run.state = 'second-chance'; run.hero.hp = 0; assert.ok(run.revive());
  assert.equal(run.enemy.damageMultiplier, .75); assert.ok(run.enemy.weakened);
  run.completeFloor(); assert.ok(run.chooseReward(run.offers.find(item => !item.skipFloor).id)); run.startFloor();
  assert.equal(run.enemy.damageMultiplier, .75);
  const clean = new Run('mage'); clean.startFloor();
  assert.equal(clean.enemy.damageMultiplier, 1); assert.equal(clean.enemy.weakened, false);
});

test('Видок отменяет пятый удар под порчей; порча сама не наносит периодического урона', () => {
  const run = new Run('mage'); grant(run); grant(run, REWARD_BY_ID['vidocq-mask']); run.startFloor();
  run.hero.hp = 10000; const hp = run.enemy.hp;
  for (let n = 1; n <= 5; n++) {
    const events = []; run.strike(false, events);
    assert.equal(events[0].masked, n === 5);
    assert.equal(events[0].damage === 0, n === 5);
  }
  assert.equal(run.enemy.hp, hp);
  run.nextHero = run.nextEnemy = 100; run.tick(5); assert.equal(run.enemy.hp, hp);
});

test('инвентарь описывает постоянную порчу и показывает множитель без NaN', () => {
  const run = new Run('mage'); grant(run);
  assert.match(stackDescription(curse, 1).join(' '), /25%/);
  const html = inventoryScreen(run, () => '');
  assert.ok(html.includes('×0,75')); assert.ok(!html.includes('NaN'));
});
