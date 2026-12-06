import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, rewardOffers, seededRandom, damage } from '../src/game.js';
import { REWARD_BY_ID } from '../src/data.js';
import { inventoryScreen } from '../src/inventory.js';
const item = REWARD_BY_ID['laser-designator'];
function grant(run, reward = item) { run.state = 'reward'; run.offers = [reward]; return run.chooseReward(reward.id); }
function ready() { const r = new Run('archer'); grant(r); r.startFloor(); r.enemy.hp = r.enemy.maxHp = 10000; r.hero.hp = r.hero.maxHp = 10000; return r; }
function strike(r, hero = true) { const events = []; r.strike(hero, events); return events.find(e => e.type === 'hit'); }

test('ЛЦУ выпадает только Лучнику, уникален и не вытесняет особую награду', () => {
  for (const hero of ['barbarian', 'mage', 'archer']) {
    let found = false;
    for (let seed = 0; seed < 500; seed++) for (const floor of [1, 5, 10]) {
      const cards = rewardOffers(floor, seededRandom(seed), [], hero);
      assert.equal(new Set(cards.map(c => c.id)).size, 3);
      if (cards.includes(item)) found = true;
      if (floor % 5 === 0) assert.equal(cards.filter(c => c.rarity).length, 1);
      assert.ok(!rewardOffers(floor, seededRandom(seed), [item.id], hero).includes(item));
    }
    assert.equal(found, hero === 'archer');
    const r = new Run(hero); assert.equal(grant(r), hero === 'archer');
    if (hero === 'archer') assert.equal(grant(r), false);
  }
});

test('ЛЦУ утраивает ровно третий, шестой и девятый удар после защиты и множителей', () => {
  const r = ready(); r.hero.damageMultiplier = 1.2;
  const normal = damage(r.hero, r.enemy);
  for (let n = 1; n <= 9; n++) {
    const event = strike(r); assert.equal(event.critical, n % 3 === 0);
    assert.equal(event.damage, normal * (n % 3 === 0 ? 3 : 1));
    const counter = r.enemy.incomingAttacks;
    assert.equal(strike(r, false).critical, false);
    assert.equal(r.enemy.incomingAttacks, counter);
  }
});

test('мультикаст считает каждое попадание; вампиризм лечит от фактического критического урона', () => {
  const r = ready(); r.hero.hp = 100;
  r.hero.hitsPerAttack = 2; r.hero.lifeStealRate = .1;
  r.enemy.defense = 0; r.nextEnemy = 100;
  const events = r.tick(2 / r.hero.speed);
  assert.deepEqual(events.filter(e => e.type === 'hit').map(e => [e.damage, e.critical]), [[13, false], [13, false], [39, true], [13, false]]);
  assert.equal(r.hero.hp, 107);
  r.enemy.hp = 1; r.enemy.incomingAttacks = 2;
  const e = strike(r); assert.equal(e.damage, 1); assert.ok(e.critical);
});

test('крит не пробивает щит и уклонение котов; пропущенный удар расходует счётчик', () => {
  const r = ready(); r.enemy.incomingAttacks = 2;
  const normal = damage(r.hero, r.enemy); r.enemy.shield = normal * 3 + 10;
  const blocked = strike(r); assert.equal(blocked.damage, 0); assert.equal(blocked.absorbed, normal * 3);
  assert.equal(r.enemy.shield, 10);
  r.boss = {skill:'fifth-dodge'}; r.enemy.incomingAttacks = 14;
  const dodged = strike(r); assert.ok(dodged.critical); assert.ok(dodged.dodged); assert.equal(dodged.damage, 0);
  assert.equal(strike(r).critical, false);
});

test('счётчик сбрасывается на новом этаже и при возрождении; предмет сохраняется', () => {
  const r = ready(); strike(r); strike(r);
  r.state = 'second-chance'; r.hero.hp = 0; assert.ok(r.revive());
  assert.equal(r.enemy.incomingAttacks, 0); assert.equal(strike(r).critical, false);
  r.completeFloor(); grant(r, REWARD_BY_ID.armor); r.startFloor();
  assert.equal(r.enemy.incomingAttacks, 0); assert.equal(r.hero.criticalEvery, 3);
  assert.equal(new Run('archer').hero.criticalEvery, 0);
});

test('минимальный обычный урон 1 даёт крит 3; инвентарь описывает эффект без NaN', () => {
  const r = ready(); r.hero.attack = 1; r.enemy.defense = 1000; r.enemy.incomingAttacks = 2;
  assert.equal(strike(r).damage, 3);
  const html = inventoryScreen(r, () => '');
  assert.match(html, /Каждый 3-й · ×3/); assert.ok(!html.includes('NaN'));
});
