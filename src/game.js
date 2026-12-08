import { HEROES, enemiesForFloor, bossForFloor, REWARDS, SPECIAL_REWARDS, FLOORS, BALANCE } from './data.js';
import { rewardEffects, rewardHealing } from './healing.js';

export function seededRandom(seed = 1) {
  let state = seed >>> 0;
  return () => { state += 0x6D2B79F5; let n = state; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61); return ((n ^ n >>> 14) >>> 0) / 4294967296; };
}
export function armorDamageBonus(attacker) {
  return Math.max(0, attacker.defense ?? 0) * (attacker.armorDamageRate ?? 0);
}
export function damage(attacker, defender) {
  const power = Math.max(1, attacker.attack + armorDamageBonus(attacker));
  const afterArmor = Math.max(power * (1 - BALANCE.maxArmorReduction), power - Math.max(0, defender.defense));
  return Math.max(1, Math.round(afterArmor * (attacker.damageMultiplier ?? 1) * (defender.damageTakenMultiplier ?? 1)));
}
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

function weightedIndex(pool, rng) {
  let ticket = rng() * pool.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  for (let i = 0; i < pool.length; i++) {
    ticket -= pool[i].weight ?? 1;
    if (ticket < 0) return i;
  }
  return pool.length - 1;
}

export function enemyForFloor(floor, rng = Math.random, previousRarity = null) {
  const pool = enemiesForFloor(floor).filter(enemy => floor < 31 || previousRarity !== 'rare' || enemy.rarity !== 'rare');
  return pool[weightedIndex(pool, rng)];
}

export function rewardStatValue(effect, current, firstCopy) {
  const add = firstCopy && effect.firstAdd !== undefined ? effect.firstAdd : (effect.add ?? 0);
  const multiply = firstCopy ? (effect.firstMultiply ?? effect.multiply ?? 1) : (effect.multiply ?? 1);
  let value = effect.set ?? ((current + add) * multiply);
  if (effect.round) value = Math.round(value);
  if (effect.max !== undefined) value = Math.min(effect.max, value);
  return value;
}

export function rewardCopyLimit(item, heroId) {
  return item.id === 'counts-gift' && HEROES[heroId]?.baseLifeSteal ? 3 : item.maxCopies;
}

export function rewardEligible(item, heroId, ownedItems = [], floor = Infinity, consumables = {}) {
  const copies = ownedItems.filter(id => id === item.id).length;
  const multiclass = ownedItems.includes('safety-textbook');
  return (!item.consumable || (consumables[item.id] ?? 0) < item.consumable.capacity) && floor >= (item.minFloor ?? 1) && (multiclass || !item.heroes || item.heroes.includes(heroId)) && (!item.unique || copies === 0) && (!rewardCopyLimit(item, heroId) || copies < rewardCopyLimit(item, heroId));
}

export function rewardOffers(cleared, rng = Math.random, ownedItems = [], heroId = 'barbarian', specialRarity = null, consumables = {}) {
  const pool = REWARDS.filter(item => rewardEligible(item, heroId, ownedItems, cleared, consumables));
  const milestone = cleared > 0 && cleared % 5 === 0;
  const offers = [];
  while (offers.length < (milestone ? 2 : 3)) offers.push(pool.splice(weightedIndex(pool, rng), 1)[0]);
  if (milestone) {
    const rarity = cleared % 10 === 0 ? 'legendary' : (specialRarity ?? (rng() < BALANCE.milestoneLegendaryChance ? 'legendary' : 'cursed'));
    const specialPool = SPECIAL_REWARDS.filter(item => item.rarity === rarity && rewardEligible(item, heroId, ownedItems, cleared));
    const special = specialPool[weightedIndex(specialPool, rng)];
    offers.splice(Math.floor(rng() * 3), 0, special);
  }
  return offers;
}

export class Run {
  constructor(heroId, rng = Math.random, observer = null) {
    if (!HEROES[heroId]) throw new Error('Неизвестный герой');
    this.heroId = heroId;
    this.observer = observer;
    this.hero = { ...HEROES[heroId].stats, hp: HEROES[heroId].stats.maxHp, damageTakenMultiplier: 1, damageMultiplier: 1, enemyDamageMultiplier: 1, armorDamageRate: 0, criticalEvery: 0, criticalMultiplier: 1, lifeStealRate: HEROES[heroId].baseLifeSteal ?? 0, overhealToMaxHp: HEROES[heroId].overhealToMaxHp ?? false, hitsPerAttack: 1, secondHitScale: 1, evadeEvery: 0, incomingAttacks: 0 };
    this.healingCarry = 0;
    this.lifeStealGrowth = 0;
    this.rng = rng;
    this.cleared = 0;
    this.items = [];
    this.itemHealing = {};
    this.consumables = Object.fromEntries(REWARDS.filter(item => item.consumable).map(item => [item.id, item.consumable.startCount ?? 0]));
    this.consumablesUsed = {};
    this.consumableHealing = {};
    this.state = 'ready';
    this.offers = [];
    this.rewardVersion = 0;
    this.rerollsRemaining = 2;
    this.rewardRarity = null;
    this.skippedFloor = false;
    this.bossHealing = 0;
    this.secondChanceUsed = false;
  }
  emit(type, detail = {}) {
    try { this.observer?.(type, detail, this); } catch { /* Observability cannot affect combat. */ }
  }
  startFloor() {
    if (this.state !== 'ready') return false;
    this.skippedFloor = false;
    this.bossHealing = 0;
    this.floor = this.cleared + 1;
    this.isBoss = this.floor % 10 === 0;
    this.boss = bossForFloor(this.floor);
    const template = this.boss ?? enemyForFloor(this.floor, this.rng, this.enemyRarity);
    this.enemyPresentation = { size: template.spriteSize ?? (this.isBoss ? 215 : 191), x: template.spriteX ?? (this.isBoss ? 254 : 274) };
    this.enemyId = template.id;
    this.enemyName = template.name;
    this.enemyAbility = template.ability ?? null;
    this.enemySkillName = template.skillName ?? '';
    this.enemyMechanic = template.mechanic ?? '';
    this.enemyUnlockFloor = template.minFloor ?? 1;
    this.enemyRarity = this.isBoss ? 'boss' : (template.rarity ?? 'common');
    this.enemy = { ...template.stats };
    this.enemy.damageMultiplier = this.hero.enemyDamageMultiplier;
    this.enemy.weakened = this.items.includes('bowel-curse');
    this.enemy.maxHp = Math.round(this.enemy.maxHp * (1 + BALANCE.hpGrowth * (this.floor - 1)) * (this.isBoss ? BALANCE.bossHpMultiplier : 1));
    this.enemy.hp = this.enemy.maxHp;
    this.enemy.attack = Math.round(this.enemy.attack * (1 + BALANCE.attackGrowth * (this.floor - 1)) * (this.isBoss ? BALANCE.bossAttackMultiplier : 1));
    this.enemy.defense += Math.floor((this.floor - 1) / BALANCE.defenseEvery);
    this.location = this.isBoss ? FLOORS.find(floor => floor.texture === this.boss.arena) : pick(FLOORS, this.rng);
    this.enemyStart = { ...this.enemy };
    this.resetCombat();
    this.emit('floor_started');
    return true;
  }
  resetCombat() {
    this.enemy = { ...this.enemyStart };
    this.enemy.shield = 0;
    this.enemy.attacks = 0;
    this.enemy.incomingAttacks = 0;
    this.enemy.enraged = false;
    this.enemy.heroAttackCycles = 0;
    this.enemy.reflectionSpent = 0;
    this.enemy.mirrorGuard = false;
    this.enemy.pendingCounter = false;
    this.enemy.emergencyHealUsed = false;
    this.enemy.deathSaves = 0;
    if (this.boss?.skill === 'double-blessing') this.enemy.heroMaxHpAtStart = this.hero.maxHp;
    this.hero.incomingAttacks = 0;
    this.time = 0;
    this.nextHero = 1 / this.hero.speed;
    this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;
    this.state = this.isBoss ? 'boss-intro' : 'battle';
  }
  revive() {
    if (this.state !== 'second-chance' || this.secondChanceUsed) return false;
    this.secondChanceUsed = true;
    this.hero.hp = this.hero.maxHp;
    this.healingCarry = 0;
    this.offers = [];
    this.resetCombat();
    this.emit('revived', { amount: this.hero.hp });
    return true;
  }
  declineRevive() {
    if (this.state !== 'second-chance') return false;
    this.state = 'defeat';
    this.emit('defeat', { reason: 'declined_revive' });
    return true;
  }
  beginBossFight() {
    if (this.state !== 'boss-intro') return false;
    this.state = 'battle';
    return true;
  }
  tick(seconds) {
    if (this.state !== 'battle' || !Number.isFinite(seconds) || seconds <= 0) return [];
    const target = this.time + seconds;
    const events = [];
    while (this.state === 'battle' && Math.min(this.nextHero, this.nextEnemy) <= target) {
      const fromHero = this.nextHero <= this.nextEnemy;
      this.time = fromHero ? this.nextHero : this.nextEnemy;
      if (fromHero) this.nextHero += 1 / this.hero.speed;
      else this.nextEnemy += 1 / this.enemy.speed;
      const doubleBlessing = !fromHero && this.boss?.skill === 'double-blessing' && (this.enemy.attacks + 1) % 2 === 0;
      const hits = fromHero ? this.hero.hitsPerAttack : doubleBlessing ? 2 : 1;
      for (let index = 0; index < hits && this.state === 'battle'; index++) this.strike(fromHero, events, index + 1);
    }
    this.time = target;
    return events;
  }
  strike(fromHero, events, comboIndex = 1) {
    const attacker = fromHero ? this.hero : this.enemy;
    const defender = fromHero ? this.enemy : this.hero;
    const ability = this.enemyAbility;
    if (fromHero) {
      this.enemy.incomingAttacks++;
      if (comboIndex === 1) {
        this.enemy.heroAttackCycles++;
        this.enemy.reflectionSpent = 0;
        this.enemy.mirrorGuard = ability?.kind === 'mirror' && this.enemy.heroAttackCycles % ability.every === 0;
        this.enemy.pendingCounter = ability?.kind === 'counter' && this.enemy.heroAttackCycles % ability.every === 0;
      }
    } else { if (comboIndex === 1) this.enemy.attacks++; this.hero.incomingAttacks++; }
    const dodged = fromHero && this.boss?.skill === 'fifth-dodge' && this.enemy.incomingAttacks % 5 === 0;
    const masked = !fromHero && this.hero.evadeEvery > 0 && this.hero.incomingAttacks % this.hero.evadeEvery === 0;
    const critical = fromHero && this.hero.criticalEvery > 0 && this.enemy.incomingAttacks % this.hero.criticalEvery === 0;
    const blessing = !fromHero && this.boss?.skill === 'double-blessing';
    const scale = blessing && this.enemy.attacks % 2 === 0 ? this.boss.doubleHitScale : 1;
    const effectiveAttacker = blessing ? { ...attacker, attack: (attacker.attack + this.enemy.heroMaxHpAtStart * this.boss.heroHpRate) * scale } : attacker;
    let hit = damage(effectiveAttacker, defender);
    if (critical) hit *= this.hero.criticalMultiplier;
    if (fromHero && comboIndex > 1) hit = Math.max(1, Math.round(hit * this.hero.secondHitScale));
    const heavy = !fromHero && this.boss?.skill === 'heavy-strike' && this.enemy.attacks % 3 === 0;
    if (heavy) hit = Math.max(1, Math.round(hit * 1.6));
    if (fromHero && this.enemy.mirrorGuard) hit = Math.max(1, Math.round(hit * ability.damageScale));
    if (dodged || masked) hit = 0;
    const absorbed = fromHero ? Math.min(this.enemy.shield, hit) : 0;
    if (fromHero) this.enemy.shield -= absorbed;
    const hpDamage = hit - absorbed;
    const actualDamage = Math.min(defender.hp, hpDamage);
    defender.hp = Math.max(0, defender.hp - hpDamage);
    events.push({ type: 'hit', from: fromHero ? 'hero' : 'enemy', damage: actualDamage, absorbed, heavy, critical, dodged, masked, comboIndex });
    this.emit('hit', events.at(-1));
    if (fromHero) {
      this.recoverEnemy(events);
      if (actualDamage > 0 && this.hero.lifeStealRate > 0) this.leech(actualDamage, events);
      // Armor can return damage even on a killing hit, but never returns overkill.
      if (ability?.kind === 'thorns' && actualDamage > 0) {
        const raw = Math.min(Math.max(0, this.enemy.attack - this.enemy.reflectionSpent), actualDamage * ability.rate);
        this.enemy.reflectionSpent += raw;
        if (raw > 0) this.enemyReaction(raw, events, true);
      }
    }
    if (this.hero.hp === 0) { this.finishHeroDefeat(events); return; }
    if (this.enemy.hp === 0) {
      this.completeFloor();
      events.push({ type: this.state });
      return;
    }
    if (this.isBoss) {
      if (!fromHero && this.boss.skill === 'spore-shield' && this.enemy.attacks % 3 === 0) {
        this.enemy.shield = Math.ceil(this.enemy.maxHp * 0.1);
        events.push({ type: 'shield', value: this.enemy.shield });
      }
      if (fromHero && this.boss.skill === 'audit-rage' && !this.enemy.enraged && this.enemy.hp <= this.enemy.maxHp / 2) {
        this.enemy.enraged = true; this.enemy.attack *= 1.2;
        this.nextEnemy = this.time + (this.nextEnemy - this.time) / 1.25;
        this.enemy.speed *= 1.25;
        events.push({ type: 'rage' });
      }
    }
    // A double hit is one attack cycle. Reactions occur after the full combo.
    if (fromHero && comboIndex >= this.hero.hitsPerAttack && this.state === 'battle') {
      if (this.enemy.pendingCounter || this.enemy.mirrorGuard) {
        const power = this.enemy.attack * (this.enemy.pendingCounter ? ability.scale : 1);
        this.enemy.pendingCounter = false; this.enemy.mirrorGuard = false;
        this.enemyReaction(power, events);
        // The counter replaces the nearest ordinary enemy attack.
        this.nextEnemy = this.time + 1 / this.enemy.speed;
        if (this.hero.hp === 0) this.finishHeroDefeat(events);
      }
    }
  }
  finishHeroDefeat(events) {
    this.state = this.secondChanceUsed ? 'defeat' : 'second-chance';
    events.push({ type: this.state });
    if (this.state === 'defeat') this.emit('defeat', { reason: 'death' });
  }
  enemyReaction(power, events, reflected = false) {
    // Direct resolution deliberately avoids strike(): no recursion or vampirism.
    this.hero.incomingAttacks++;
    if (!reflected) this.enemy.attacks++;
    const masked = this.hero.evadeEvery > 0 && this.hero.incomingAttacks % this.hero.evadeEvery === 0;
    const hit = masked ? 0 : damage({attack:power, damageMultiplier:this.enemy.damageMultiplier}, this.hero);
    const actualDamage = Math.min(this.hero.hp, hit);
    this.hero.hp = Math.max(0, this.hero.hp - hit);
    const event = {type:'hit', from:'enemy', damage:actualDamage, absorbed:0, heavy:false, critical:false, dodged:false, masked, comboIndex:1, reflected, counter:!reflected};
    events.push(event); this.emit('hit', event);
  }
  recoverEnemy(events) {
    const ability = this.enemyAbility;
    if (ability?.kind === 'last-stand' && this.enemy.hp === 0 && this.enemy.deathSaves < ability.saves) {
      this.enemy.deathSaves++;
      const speed = this.enemy.speed;
      this.enemy.attack = this.enemyStart.attack * (1 + ability.attackBonus * this.enemy.deathSaves);
      this.enemy.speed = this.enemyStart.speed * (1 + ability.speedBonus * this.enemy.deathSaves);
      this.nextEnemy = this.time + Math.max(0, this.nextEnemy - this.time) * speed / this.enemy.speed;
      this.enemy.hp = Math.max(1, Math.round(this.enemy.maxHp * ability.healRate));
      events.push({type:'enemy-heal', amount:this.enemy.hp, revived:true});
    } else if (ability?.kind === 'emergency-heal' && !this.enemy.emergencyHealUsed && this.enemy.hp > 0 && this.enemy.hp < this.enemy.maxHp * ability.threshold) {
      this.enemy.emergencyHealUsed = true;
      const healed = Math.min(Math.round(this.enemy.maxHp * ability.healRate), this.enemy.maxHp - this.enemy.hp);
      this.enemy.hp += healed;
      events.push({type:'enemy-heal', amount:healed});
    }
  }
  get healingMultiplier() {
    return this.state === 'battle' && this.enemyAbility?.kind === 'healing-suppression' ? this.enemyAbility.multiplier : 1;
  }
  get lifeStealBlocked() {
    return this.boss?.skill === 'no-life-steal' && ['boss-intro', 'battle', 'second-chance'].includes(this.state);
  }
  useConsumable(id) {
    const item = REWARDS.find(item => item.id === id && item.consumable);
    if (!item || this.state !== 'battle' || this.hero.hp <= 0 || this.hero.hp >= this.hero.maxHp || !(this.consumables[id] > 0)) return 0;
    const healed = Math.min(Math.round(this.hero.maxHp * item.consumable.healRate * this.healingMultiplier), this.hero.maxHp - this.hero.hp);
    if (healed <= 0) return 0;
    this.consumables[id]--;
    this.hero.hp += healed;
    this.consumablesUsed[id] = (this.consumablesUsed[id] ?? 0) + 1;
    this.consumableHealing[id] = (this.consumableHealing[id] ?? 0) + healed;
    if (this.hero.hp >= this.hero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
    this.emit('healing', { amount: healed, source: 'flask' });
    return healed;
  }
  leech(actualDamage, events) {
    if (this.lifeStealBlocked) return;
    if (this.hero.hp >= this.hero.maxHp && !this.hero.overhealToMaxHp) { this.healingCarry = 0; return; }
    this.healingCarry += actualDamage * this.hero.lifeStealRate * this.healingMultiplier;
    const whole = Math.floor(this.healingCarry + 1e-9);
    this.healingCarry = Math.max(0, this.healingCarry - whole);
    const healed = Math.min(whole, this.hero.maxHp - this.hero.hp);
    const growth = this.hero.overhealToMaxHp ? whole - healed : 0;
    if (growth > 0) { this.hero.maxHp += growth; this.lifeStealGrowth += growth; }
    if (healed + growth > 0) { this.hero.hp += healed + growth; events.push({ type: 'heal', amount: healed + growth, maxHpGrowth: growth }); }
    if (healed + growth > 0) this.emit('healing', { amount: healed, growth, source: 'life_steal' });
    if (this.hero.hp >= this.hero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
  }
  completeFloor(skipped = false) {
    if (this.state === 'reward') return false;
    this.cleared++;
    this.skippedFloor = skipped;
    this.bossHealing = this.isBoss && !skipped ? Math.min(Math.round(this.hero.maxHp * 0.25), this.hero.maxHp - this.hero.hp) : 0;
    this.hero.hp += this.bossHealing;
    if (this.bossHealing) this.emit('healing', { amount: this.bossHealing, source: 'boss' });
    if (this.hero.hp >= this.hero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
    this.state = 'reward';
    this.rewardVersion++;
    this.offers = rewardOffers(this.cleared, this.rng, this.items, this.heroId, null, this.consumables);
    this.rewardRarity = this.offers.find(item => item.rarity)?.rarity ?? null;
    this.emit('floor_cleared', { skipped });
  }
  rerollRewards(version = this.rewardVersion) {
    if (this.state !== 'reward' || this.rerollsRemaining <= 0 || version !== this.rewardVersion) return false;
    const previous = new Set(this.offers.map(item => item.id));
    const next = rewardOffers(this.cleared, this.rng, this.items, this.heroId, this.rewardRarity, this.consumables);
    // A fixed or unlucky RNG must still produce a different set, without a retry loop.
    if (next.every(item => previous.has(item.id))) {
      const replacements = REWARDS.filter(item => rewardEligible(item, this.heroId, this.items, this.cleared, this.consumables) && !previous.has(item.id) && !next.some(other => other.id === item.id));
      if (!replacements.length) return false;
      next[next.findIndex(item => !item.rarity)] = replacements[weightedIndex(replacements, this.rng)];
    }
    this.offers = next;
    this.rerollsRemaining--;
    this.rewardVersion++;
    this.emit('rerolled');
    return true;
  }
  chooseReward(id, version = this.rewardVersion) {
    if (this.state !== 'reward' || version !== this.rewardVersion) return false;
    const reward = this.offers.find(item => item.id === id);
    if (!reward) return false;
    if (!rewardEligible(reward, this.heroId, this.items, this.cleared || Infinity, this.consumables)) return false;
    if (reward.consumable) this.consumables[id] = (this.consumables[id] ?? 0) + 1;
    const effects = rewardEffects(reward);
    for (const effect of effects) {
      if (effect.stat === 'hp') {
        const healed = Math.min(rewardHealing(effect, this.hero.maxHp), this.hero.maxHp - this.hero.hp);
        this.hero.hp += healed;
        this.itemHealing[id] = (this.itemHealing[id] ?? 0) + healed;
        if (healed) this.emit('healing', { amount: healed, source: 'reward' });
        continue;
      }
      this.hero[effect.stat] = rewardStatValue(effect, this.hero[effect.stat], !this.items.includes(reward.id));
    }
    this.hero.maxHp = Math.max(1, this.hero.maxHp);
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp);
    if (this.hero.hp >= this.hero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
    this.items.push(reward.id);
    this.offers = [];
    this.state = 'ready';
    if (reward.skipFloor) {
      this.startFloor();
      this.enemy.hp = 0;
      this.completeFloor(true);
    }
    return true;
  }
}
