import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { REWARD_BY_ID, ALL_REWARDS, REWARDS } from '../src/data.js';
import { elementFor } from '../src/elements.js';
import { applyCode, codes } from '../src/secrets.js';

function build(...ids) {
  const run = new Run('barbarian', seededRandom(27));
  for (const id of ids) run.applyReward(REWARD_BY_ID[id]);
  return run;
}

function battle(run) {
  assert.ok(run.startFloor());
  if (run.isBoss) assert.ok(run.beginBossFight());
  // Isolate the proc by keeping the target alive and the direct damage at 20.
  run.enemy.maxHp = run.enemy.hp = 5000;
  run.enemy.attack = run.hero.defense + 20;
  run.enemyAbility = null;
  return run;
}

test('Стихии: ровно десять меток, без повторов и стартовой фласки', () => {
  assert.equal(ALL_REWARDS.filter(item => elementFor(item.id)).length, 10);
  const run = build('potion', 'feast', 'suspicious-broth', 'elven-bread', 'boots');
  assert.deepEqual(run.elementCounts, { lightning: 0, stone: 0, life: 4 });
  assert.equal(run.activeLink, null);
  assert.equal(run.selectLink('life'), false);
  assert.equal(run.selectLink('shield'), false);
  const copy = build('hustle-socks', 'hustle-socks');
  assert.equal(copy.activeLink, null);
  copy.applyReward(REWARD_BY_ID['archmage-boots']);
  assert.equal(copy.activeLink, 'lightning');
  assert.deepEqual(build('armor', 'confidence-pot', 'paladin-shield', 'debtor-boots').elementCounts,
    { lightning: 1, stone: 3, life: 0 });
});

test('Смена со следующего боя, без повторного запуска или сложения бонусов', () => {
  const run = battle(build('feast', 'armor', 'confidence-pot', 'hustle-socks', 'archmage-boots'));
  assert.equal(run.activeLink, 'shield');
  assert.equal(run.battleLink, 'shield');
  assert.ok(run.selectLink('lightning'));
  assert.equal(run.battleLink, 'shield');
  assert.equal(run.nextHero, 1 / run.combatHero.speed);
  const events = [];
  run.strike(false, events);
  assert.equal(events[0].damage, 20);
  run.completeFloor();
  assert.ok(run.chooseReward(run.offers.find(item => !item.skipFloor).id));
  battle(run);
  assert.equal(run.battleLink, 'lightning');
  const timer = .75 / run.combatHero.speed;
  assert.equal(run.nextHero, timer);
  run.tick(timer);
  assert.equal(run.nextHero, timer + 1 / run.combatHero.speed);
  assert.ok(run.selectLink('stone'));
  assert.equal(run.battleLink, 'lightning');
  assert.equal(run.selectLink('invalid'), false);
  assert.equal(run.activeLink, 'stone');
});

test('Второе дыхание: третья атака за бой, без повторного лечения от дополнительных ударов', () => {
  const run = battle(build('hustle-socks', 'feast'));
  const healing = [];
  run.observer = (type, detail) => { if (type === 'healing') healing.push(detail); };
  run.hero.hitsPerAttack = 2;
  run.magic = { multi: 1 };
  run.hero.hp = 66;
  run.nextEnemy = 100;
  const interval = 1 / run.combatHero.speed;
  assert.equal(run.tick(2.1 * interval).filter(x => x.type === 'hit').length, 6);
  assert.equal(run.hero.hp, 66);
  assert.equal(run.tick(4 * interval).filter(x => x.type === 'heal').length, 1);
  assert.equal(run.hero.hp, 71);
  assert.deepEqual(healing, [{amount: 5, source: 'reward'}]);
  assert.equal(run.consumables['sturdy-flask'], 1);
});

test('Второе дыхание: ограничение нехваткой HP, минимум один, учёт проклятия, без подлечивания позже', () => {
  for (const [maxHp, hp, expected] of [[160, 159, 1], [160, 160, 0], [10, 5, 1], [160, 100, 3]]) {
    const run = battle(build('hustle-socks', 'elven-bread'));
    run.hero.maxHp = maxHp;
    run.hero.hp = hp;
    run.effects.add('expired_potion', 'test');
    run.nextEnemy = 100;
    const events = run.tick(3.1 / run.combatHero.speed);
    assert.equal(events.find(e => e.type === 'heal')?.amount ?? 0, expected);
    assert.equal(run.hero.hp, hp + expected);
    run.hero.hp--;
    assert.equal(run.tick(3 / run.combatHero.speed).some(e => e.type === 'heal'), false);
  }
});

test('Камень: уклонение и отражение не расходуют защиту, прямой контрудар расходует', () => {
  const run = battle(build('armor', 'confidence-pot'));
  const damage = [], events = [];
  run.observer = (type, detail) => { if (type === 'hit') damage.push(detail.damage); };
  run.hero.evadeEvery = 1;
  run.strike(false, events);
  run.hero.evadeEvery = 0;
  run.enemyReaction(run.enemy.attack, events, true);
  run.enemyReaction(run.enemy.attack, events);
  run.selectLink('stone');
  run.strike(false, events);
  assert.deepEqual(damage, [0, 20, 15, 20]);
});

test('Живой щит: строго ниже 50%, не смягчает переход через порог, не тратится на уклонение', () => {
  const run = battle(build('feast', 'armor'));
  run.hero.hp = 100;
  const events = [];
  run.strike(false, events); // 80/160
  run.strike(false, events); // 60/160
  run.hero.evadeEvery = 3;
  run.strike(false, events);
  run.strike(false, events);
  run.strike(false, events);
  assert.deepEqual(events.map(e => e.damage), [20, 20, 0, 13, 20]);
  assert.equal(run.consumables['sturdy-flask'], 1);
});

test('Щит: низкий старт или непрямой урон ставят защиту; второй шанс начинается заново', () => {
  for (const start of [79, 90]) {
    const run = build('feast', 'armor');
    run.hero.hp = start;
    battle(run);
    const events = [];
    run.eventDamage(run.hero, 20, events);
    run.strike(false, events);
    assert.deepEqual(events.map(e => e.damage), [20, 13]);
    run.hero.hp = 1;
    run.strike(false, events);
    assert.ok(run.revive());
    assert.equal(run.shieldArmed, false);
    assert.equal(run.guardSpent, false);
  }
});

function offer(floor, rng = () => 0) {
  const run = new Run('barbarian', rng);
  run.cleared = floor - 1;
  finish(run);
  return run;
}
function finish(run) {
  assert.ok(run.startFloor());
  if (run.isBoss) run.beginBossFight();
  run.enemy.hp = 0;
  run.completeFloor();
}
const ids = run => run.offers.map(item => item.id).sort();
const unlocked = run => run.offers.find(item => !item.skipFloor && item.id !== run.frozenId);

test('Заморозка: все позиции, переходы 4→5, 5→6, 9→10, 10→11, защита от рэролла на обоих экранах', () => {
  for (const floor of [1,4,5,9,10]) for (let seed = 0; seed < 25; seed++) for (let index = 0; index < 3; index++) {
    const run = offer(floor, seed === 0 ? () => 0 : seededRandom(seed));
    const item = run.offers[index];
    if (!REWARDS.includes(item)) {
      assert.equal(run.freeze(index), false);
      assert.equal(run.freezesRemaining, 1);
      continue;
    }
    assert.equal(run.freeze(index, run.rewardVersion - 1), false);
    assert.ok(run.freeze(index));
    assert.equal(run.freeze(index), false);
    assert.equal(run.freezesRemaining, 0);
    for (let screen = 0; screen < 2; screen++) {
      assert.equal(run.offers[index].id, item.id);
      assert.equal(run.frozenId, item.id);
      const before = ids(run);
      const rarity = run.offers.find(x => x.rarity)?.rarity;
      assert.equal(Boolean(rarity), run.cleared % 5 === 0);
      if (run.cleared % 10 === 0) assert.equal(rarity, 'legendary');
      assert.ok(run.rerollRewards());
      assert.notDeepEqual(ids(run), before);
      assert.equal(run.offers[index].id, item.id);
      assert.equal(run.offers.length, 3);
      assert.equal(new Set(ids(run)).size, 3);
      assert.equal(run.offers.find(x => x.rarity)?.rarity, rarity);
      assert.ok(run.chooseReward(unlocked(run).id));
      assert.equal(run.frozenId, null);
      finish(run);
    }
    assert.equal(run.frozenId, null);
    assert.equal(run.freezesRemaining, 0);
  }
});

test('Заморозка: выбор самой карты не дублирует награду, новый забег чист', () => {
  const run = offer(1);
  assert.equal(run.freeze(-1), false);
  assert.equal(run.freeze(3), false);
  assert.equal(run.freeze('0'), false);
  assert.ok(run.freeze(0));
  assert.equal(run.frozenId, 'sturdy-flask');
  assert.ok(run.chooseReward('sturdy-flask'));
  finish(run);
  assert.equal(run.frozenId, null);
  assert.equal(ids(run).includes('sturdy-flask'), false);
  assert.equal(run.consumables['sturdy-flask'], 2);
  assert.equal(run.items.length, 1);
  const fresh = offer(1);
  assert.equal(fresh.freezesRemaining, 1);
  assert.equal(fresh.frozenId, null);
});

test('Перенос проверяет вместимость, уникальность и последнюю возможность мультикласса', () => {
  for (const [id, extra] of [['sturdy-flask','sturdy-flask'], ['offensive-shield','offensive-shield'], ['laser-designator','bowel-curse']]) {
    const run = offer(16);
    run.applyReward(REWARD_BY_ID['safety-textbook']);
    run.offers = [REWARD_BY_ID[id], REWARD_BY_ID.axe, REWARD_BY_ID.armor];
    assert.ok(run.freeze(0));
    assert.ok(run.chooseReward('axe'));
    run.applyReward(REWARD_BY_ID[extra]); // intervening event
    finish(run);
    assert.equal(ids(run).includes(id), false);
    assert.equal(run.frozenId, null);
    assert.equal(run.offers.length, 3);
  }
});

test('Отмена на том же экране возвращает попытку и позволяет выбрать другую снежинку', () => {
  const run = offer(1);
  const offers = run.offers;
  const firstVersion = run.rewardVersion;
  assert.ok(run.freeze(0, firstVersion));
  const lockedVersion = run.rewardVersion;
  assert.equal(run.unfreeze(0, firstVersion), false);
  assert.equal(run.unfreeze(1, lockedVersion), false);
  assert.ok(run.unfreeze(0, lockedVersion));
  assert.equal(run.freezesRemaining, 1);
  assert.equal(run.frozenId, null);
  assert.equal(run.offers, offers);
  assert.equal(run.chooseReward(offers[0].id, firstVersion), false);
  assert.equal(run.rerollRewards(lockedVersion), false);
  assert.equal(run.items.length, 0);
  assert.equal(run.freeze(0, firstVersion), false);
  assert.ok(run.freeze(1));
  assert.equal(run.frozenId, offers[1].id);
  assert.equal(run.unfreeze(1, lockedVersion), false);
  assert.ok(run.rerollRewards());
  assert.equal(run.frozenId, offers[1].id);
  assert.equal(run.unfreeze(1, lockedVersion), false);
  assert.ok(run.unfreeze(1));
  assert.ok(run.freeze(1));
  assert.equal(run.unfreeze(1, lockedVersion), false);
  assert.equal(run.freezesRemaining, 0);
});

test('Отмена принесённой заморозки снимает защиту без возврата уже потраченной попытки', () => {
  const run = offer(1);
  assert.ok(run.freeze(0));
  const id = run.frozenId;
  const oldVersion = run.rewardVersion;
  assert.ok(run.chooseReward(unlocked(run).id));
  finish(run);
  assert.equal(run.frozenId, id);
  assert.equal(run.unfreeze(0, oldVersion), false);
  assert.equal(run.canUnfreeze(0), true);
  assert.ok(run.unfreeze(0));
  assert.equal(run.offers[0].id, id);
  assert.equal(run.items.includes(id), false);
  assert.equal(run.freezesRemaining, 0);
  assert.equal(run.frozenId, null);
  assert.equal(run.freeze(0), false);
  assert.equal(run.freeze(1), false);
  assert.ok(run.rerollRewards());
  assert.equal(ids(run).includes(id), false);
  assert.equal(new Set(ids(run)).size, 3);
});

test('Стартовые и событийные награды не замораживаются; пропуски не теряют ожидающую карту', () => {
  const starter = build();
  applyCode(starter, codes.find(code => code.effects.choice), 'entered');
  assert.equal(starter.state, 'starter');
  assert.equal(starter.freeze(0), false);
  const run = offer(1);
  const id = run.offers[1].id;
  assert.ok(run.freeze(1));
  assert.ok(run.chooseReward(unlocked(run).id));
  run.randomEvents.current = { instanceId: 'test' };
  run.applyEventResult({effectId:'jackpot', itemIds:['archmage-boots']}, 'test');
  assert.equal(run.frozenId, null);
  assert.equal(run.freeze(0), false);
  assert.ok(run.chooseReward('archmage-boots'));
  run.effects.add('magic_debt', 'test');
  run.effects.add('fortune_smile', 'test');
  for (let n = 0; n < 3; n++) {
    finish(run);
    assert.equal(run.state, 'ready');
    assert.equal(run.frozenId, null);
  }
  finish(run);
  assert.ok(run.fortuneReward);
  assert.equal(run.frozenId, null);
  assert.equal(run.freeze(0), false);
  assert.ok(run.chooseReward(run.offers[0].id));
  finish(run);
  assert.equal(run.frozenId, id);
  assert.ok(run.chooseReward(id));
  assert.equal(run.frozenId, null);
});
