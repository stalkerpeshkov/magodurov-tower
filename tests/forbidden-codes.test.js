import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom, damage, rewardEligible } from '../src/game.js';
import { EFFECT_BY_ID, SLOGANS } from '../src/random-events/config.js';
import { HEROES, REWARD_BY_ID } from '../src/data.js';
import { codes, rollCode, collection, applyCode, discover, chooseStarter } from '../src/secrets.js';

const stats = {
  MAMINCHAMPION: { hp: 1.25 },
  BIGBONK: { damage: 1.2 },
  COFFEE: { speed: 1.2 },
  IRONPANTS: { armor: 5 },
  LUCKYME: { rolls: 5 },
  BLOODSUCKER: { leech: 0.1 },
  CRITICALERROR: {},
  RICHGOBLIN: { pool: 'legendary', count: 1 },
  NOTTODAY: {},
  DOUBLECAST: {},
  GODBLESSME: { hp: 1.5 },
  BERSERKER: { damage: 1.5 },
  MATRIX: { speed: 1.5 },
  GOBLINAPPROVED: { pool: 'rare', count: 3 },
  ITJUSTWORKS: { pool: 'legendary', count: 3, choice: true },
  FPS30: { damage: 2, speed: 0.7 },
  WANTED5: { damage: 1.1, speed: 1.1, hp: 1.1 },
  IDDQD: { hp: 3 },
  IDKFA: { pool: 'legendary', count: 3 },
  MAGODUR: { damage: 1.5, speed: 1.5, hp: 1.5 },
};
const codeFor = text => codes.find(code => code.text === text);
const use = (run, text) => applyCode(run, codeFor(text), 'entered');
const close = (actual, expected, context) => assert.ok(Math.abs(actual - expected) < 1e-9, `${context}: ${actual} != ${expected}`);
const jsonStorage = initial => {
  let raw = initial;
  return { getItem: () => raw ?? null, setItem: (_, next) => { raw = next; }, removeItem: () => { raw = null; } };
};

test('all 20 normalized combinations resolve; invalid or overlong input is harmless; progress survives reload', () => {
  const storage = jsonStorage('{');
  const book = collection(() => storage);
  assert.equal(book.known.size, 0);
  assert.deepEqual(new Set(codes.map(c => c.text)), new Set(Object.keys(stats)));
  assert.equal(new Set(codes.map(c => c.id)).size, 20);
  for (const text of Object.keys(stats)) {
    const code = codeFor(text);
    assert.equal(book.find(' \t' + text.toLowerCase() + '\n '), code);
    assert.ok(code.name && code.description && code.effect && code.icon);
  }
  for (const text of ['', 'NOT A SPELL', 'ID DQD', null, undefined, 0, {}, ' '.repeat(256) + 'IDDQD']) {
    assert.equal(book.find(text), undefined);
  }
  assert.equal(book.known.size, 0);
  const code = book.find('iddqd');
  assert.equal(book.note(code, 'entered'), true);
  const first = book.known.get(code.id).first;
  assert.equal(book.note(code, 'used'), false);
  assert.equal(book.note(code, 'found'), false);
  assert.equal(book.note(code, 'found'), false);
  const restored = collection(() => storage);
  assert.deepEqual(restored.known.get(code.id), { source: 'entered', first, found: 2, used: 1 });
  restored.clear();
  assert.equal(collection(() => storage).known.size, 0);
  const bogus = JSON.stringify({
    [code.id]: { source: 'entered', first, found: -1, used: 5 },
    unknown: { source: 'found', first, found: 1, used: 0 },
  });
  assert.equal(collection(() => jsonStorage(bogus)).known.size, 0);
  const inaccessible = collection(() => { throw Error('storage blocked'); });
  assert.equal(inaccessible.note(code, 'found'), true);
  assert.equal(inaccessible.known.get(code.id).found, 1);
});

test('each code has the correct isolated starting benefit for every hero', () => {
  for (const hero of Object.keys(HEROES)) for (const [text, expected] of Object.entries(stats)) {
    const base = new Run(hero, seededRandom(17));
    const run = new Run(hero, seededRandom(17));
    use(run, text);
    assert.equal(run.mode, 'cheat', text);
    assert.equal(run.magic.id, codeFor(text).id, text);
    assert.equal(run.floor ?? 0, 0, text);
    assert.equal(run.cleared, 0, text);
    let withItems = base;
    if (expected.pool) {
      const items = expected.choice ? run.offers.map(x => x.id) : run.items;
      assert.equal(items.length, expected.count, `${hero}/${text}`);
      for (const id of items) {
        const item = REWARD_BY_ID[id];
        assert.ok(item, id);
        assert.equal(expected.pool === 'rare' ? item.tier : item.rarity, expected.pool, id);
        assert.equal(rewardEligible(item, hero, withItems.items, 1, withItems.consumables, withItems.defeatedBosses), true, id);
        if (!expected.choice) withItems.applyReward(item);
      }
      if (expected.choice) {
        assert.equal(new Set(items).size, expected.count);
        assert.equal(run.startFloor(), false);
        assert.equal(chooseStarter(run, 'not-an-offer'), false);
        assert.equal(chooseStarter(run, items[0]), true);
        withItems.applyReward(REWARD_BY_ID[items[0]]);
        assert.equal(chooseStarter(run, items[0]), false);
        assert.deepEqual(run.items, [items[0]]);
        assert.equal(run.state, 'ready');
        assert.deepEqual(run.offers, []);
      }
    } else {
      assert.deepEqual(run.items, []);
    }
    const expectedHp = Math.round(withItems.hero.maxHp * (expected.hp ?? 1));
    assert.equal(run.combatHero.maxHp, expectedHp, text);
    assert.equal(run.hero.hp, expectedHp, text);
    close(run.combatHero.speed, withItems.combatHero.speed * (expected.speed ?? 1), text);
    close(run.combatHero.damageMultiplier, withItems.combatHero.damageMultiplier * (expected.damage ?? 1), text);
    close(run.combatHero.defense, withItems.combatHero.defense + (expected.armor ?? 0), text);
    close(run.combatHero.lifeStealRate, withItems.combatHero.lifeStealRate + (expected.leech ?? 0), text);
    assert.equal(run.rerollsRemaining, withItems.rerollsRemaining + (expected.rolls ?? 0), text);
    const after = { ...run.combatHero };
    use(run, text === 'IDDQD' ? 'MAGODUR' : 'IDDQD');
    assert.deepEqual(run.combatHero, after, text);
    assert.equal(run.magic.id, codeFor(text).id, text);
    assert.equal(run.startFloor(), true, text);
    assert.equal(run.floor, 1, text);
    const clean = new Run(hero);
    assert.equal(clean.mode, 'normal');
    assert.equal(clean.magic, undefined);
  }
});

function applyEvent(run, id) {
  const result = { effectId: id, category: EFFECT_BY_ID[id].category };
  const instanceId = 'goblin_slot_machine-1-10';
  run.randomEvents.current = { id: 'goblin_slot_machine', instanceId, floor: 10, sloganId: SLOGANS[0].id, status: 'result', result };
  run.applyEventResult(result, instanceId);
}

test('FPS30 remains a multiplier after a reward and boss or event modifiers', () => {
  const a = new Run('archer', seededRandom(4)), b = new Run('archer', seededRandom(4));
  use(b, 'FPS30');
  for (const r of [a, b]) {
    r.applyReward(REWARD_BY_ID['hustle-socks']);
    r.cleared = 69;
    r.startFloor();
    r.enemy.heroAttackCycles = 10;
    applyEvent(r, 'magic_hangover');
    applyEvent(r, 'rusty_blade');
  }
  assert.ok(a.effects.has('magic_hangover'));
  assert.ok(a.effects.has('rusty_blade'));
  close(a.combatHero.speed * 0.7, b.combatHero.speed, 'final speed');
  close(a.combatHero.damageMultiplier * 2, b.combatHero.damageMultiplier, 'outgoing');
});

function floorFor(run, floor) {
  run.state = 'ready';
  run.cleared = floor - 1;
  assert.equal(run.startFloor(), true);
  if (run.isBoss) assert.equal(run.beginBossFight(), true);
}

test('only real boss wins in ordinary runs give one discoverable code per 50-floor milestone', () => {
  const book = collection(() => jsonStorage());
  const discovered = [];
  const run = new Run('barbarian', seededRandom(7), (type, _d, instance) => {
    if (type === 'secret_code_discovered') discovered.push(instance.discovery.floor);
  });
  const forced = codeFor('COFFEE');
  for (const floor of [49, 50, 100, 150, 200, 250]) {
    floorFor(run, floor);
    run.enemy.hp = 0; run.completeFloor();
    assert.equal(run.cleared, floor);
    assert.equal(run.state, 'reward');
    assert.ok(run.offers.length);
    const before = { ...run.combatHero };
    const found = discover(run, book, forced);
    if (floor % 50) assert.equal(found, undefined);
    else {
      assert.equal(found.code, forced);
      assert.equal(found.fresh, floor === 50);
    }
    assert.equal(discover(run, book, forced), undefined);
    assert.equal(run.cleared, floor);
    assert.deepEqual(run.combatHero, before);
    assert.equal(run.mode, 'normal');
    assert.equal(run.magic, undefined);
  }
  assert.deepEqual(discovered, [50, 100, 150, 200, 250]);
  assert.equal(book.known.get(forced.id).found, 5);
  floorFor(run, 250); run.enemy.hp = 0; run.completeFloor();
  assert.equal(discover(run, book, forced), undefined);
  for (const scenario of ['skip', 'alive', 'cheat']) {
    const other = new Run('barbarian', seededRandom(8));
    if (scenario === 'cheat') use(other, 'BIGBONK');
    floorFor(other, 50);
    if (scenario !== 'alive') other.enemy.hp = 0;
    other.completeFloor(scenario === 'skip');
    assert.equal(discover(other, book, forced), undefined, scenario);
  }
});

function damageLab(text, hero = 'archer', item = null) {
  const run = new Run(hero, () => 0.5);
  if (text) use(run, text);
  if (item) run.applyReward(REWARD_BY_ID[item]);
  run.startFloor();
  run.enemy.hp = run.enemy.maxHp = 10000;
  run.enemy.defense = 0; run.enemyAbility = null;
  run.nextEnemy = 100;
  return run;
}

test('critical chance boundary and LCU triple cannot stack into a 6x critical', () => {
  const run = damageLab('CRITICALERROR', 'archer', 'laser-designator');
  const base = damage(run.combatHero, run.enemy);
  for (const [sample, expected, critical] of [[.19, 2, true], [.20, 1, false], [0, 3, true], [.99, 1, false]]) {
    run.rng = () => sample;
    const events = [];
    run.strike(true, events);
    const hit = events.find(e => e.type === 'hit' && e.from === 'hero');
    assert.equal(hit.damage, base * expected);
    assert.equal(hit.critical, critical);
  }
});

test('double cast adds a full hit at 15% and combines with the original half-strength item hit', () => {
  for (const [item, sample, count] of [[null, .149, 2], [null, .15, 1], ['strange-device', .149, 3], ['strange-device', .15, 2]]) {
    const run = damageLab('DOUBLECAST', 'archer', item);
    const full = damage(run.combatHero, run.enemy);
    run.rng = () => sample;
    const events = run.tick(run.nextHero + 0.001).filter(e => e.type === 'hit' && e.from === 'hero');
    assert.equal(events.length, count);
    const expected = item ? [full, Math.max(1, Math.round(full / 2)), full] : [full, full];
    assert.deepEqual(events.map(hit => hit.damage), expected.slice(0, count));
    assert.equal(run.scheduledHeroAttacks, 1);
  }
});

test('NOTTODAY saves one lethal strike before the default second chance; no endless revive', () => {
  for (const withNecromancy of [false, true]) {
    const run = damageLab('NOTTODAY', 'mage');
    if (withNecromancy) applyEvent(run, 'subscription_necromancy');
    const lose = () => {
      run.hero.hp = 1;
      run.hero.incomingAttacks = 0;
      run.nextEnemy = run.time + .01;
      run.nextHero = run.time + 100;
      run.tick(.05);
    };
    lose();
    assert.equal(run.state, 'battle');
    assert.equal(run.hero.hp, Math.round(run.combatHero.maxHp * .2));
    assert.equal(run.secondChanceUsed, false);
    if (withNecromancy) {
      lose();
      assert.equal(run.state, 'battle');
      assert.equal(run.hero.hp, Math.round(run.combatHero.maxHp * .2));
      assert.equal(run.effects.has('subscription_necromancy'), false);
    }
    lose();
    assert.equal(run.state, 'second-chance');
    assert.equal(run.revive(), true);
    lose();
    assert.equal(run.state, 'defeat');
    assert.equal(run.revive(), false);
  }
});

test('100,000 seeded code draws match tier weights and all conditionally uniform subpools', t => {
  const random = seededRandom(0x50abc);
  const weights = [.45, .30, .15, .09, .01];
  const sizes = [5, 5, 4, 3, 3];
  const count = Array(5).fill(0);
  const byCode = new Map(codes.map(c => [c.id, 0]));
  for (let i = 0; i < 100_000; i++) {
    const c = rollCode(random);
    assert.ok(c?.enabled);
    count[c.rank]++;
    byCode.set(c.id, byCode.get(c.id) + 1);
  }
  for (let rank = 0; rank < sizes.length; rank++) {
    const p = weights[rank], n = 100_000;
    const within = 1 / sizes[rank];
    const tier = codes.filter(c => c.rank === rank);
    assert.equal(tier.length, sizes[rank]);
    assert.ok(Math.abs(count[rank] - n * p) < 5 * Math.sqrt(n * p * (1 - p)));
    for (const c of tier) {
      assert.ok(Math.abs(byCode.get(c.id) - count[rank] * within) < 5 * Math.sqrt(count[rank] * within * (1 - within)));
    }
    t.diagnostic(`tier ${rank}: ${count[rank]} (expected ${n * p}); individual ${tier.map(c => byCode.get(c.id)).join('/')}`);
  }
  for (const [sample, rank] of [[0, 0], [.45, 1], [.75, 2], [.90, 3], [.99, 4], [.999999, 4]]) {
    const r = [sample, .999999];
    assert.equal(rollCode(() => r.shift()).rank, rank);
  }
});
