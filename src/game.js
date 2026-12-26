import {enterRoute} from './routes.js';
import { checkSets, contract } from './sets.js';
import { evolvedItems } from './evolutions.js';
import { newEffects, onDamage, pulse } from './builds.js';
import { LINKS, countElements, linkAvailable } from './elements.js';
import {scaleEnemy} from './scaling.js';
import {beginModifiers,checkEditions,finishModifiers,installPatch} from './boss-modifiers.js';
import { REWARD_BY_ID, HEROES, enemiesForFloor, bossForFloor, REWARDS, SPECIAL_REWARDS, FLOORS, ALL_FLOORS, BALANCE } from './data.js';
import { rewardEffects, rewardHealing } from './healing.js';
import {ActiveEffects} from './random-events/effects.js';
import {RandomEventManager} from './random-events/engine.js';
import {EFFECT_BY_ID} from './random-events/config.js';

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

export function rewardEligible(item, heroId, ownedItems = [], floor = Infinity, consumables = {}, defeatedBosses) {
  if (item.requiresAny && !item.requiresAny.some(id=>ownedItems.includes(id))) return false;
  if (item.requiresItem && !ownedItems.includes(item.requiresItem)) return false;
  if (item.requiresBoss && !defeatedBosses?.has(item.requiresBoss)) return false;
  const copies = ownedItems.filter(id => id === item.id).length;
  const multiclass = ownedItems.includes('safety-textbook') && !ownedItems.some(id => {
    const classes = REWARD_BY_ID[id]?.heroes;
    return classes && !classes.includes(heroId);
  });
  return (!item.consumable || (consumables[item.id] ?? 0) < item.consumable.capacity) && floor >= (item.minFloor ?? 1) && (multiclass || !item.heroes || item.heroes.includes(heroId)) && (!item.unique || copies === 0) && (!rewardCopyLimit(item, heroId) || copies < rewardCopyLimit(item, heroId));
}

export function rewardOffers(cleared, rng = Math.random, ownedItems = [], heroId = 'barbarian', specialRarity = null, consumables = {}, defeatedBosses, lock = null, banned = new Set()) {
  const pool = REWARDS.filter(item => !banned.has(item.id) && rewardEligible(item, heroId, ownedItems, cleared, consumables, defeatedBosses));
  const milestone = cleared > 0 && (cleared % 5 === 0 || specialRarity==='legendary' || specialRarity==='cursed');
  // Reserve precisely one ordinary slot, only if still legal in the new pool.
  const position = lock ? pool.findIndex(item => item.id === lock.id) : -1;
  const frozen = position < 0 ? null : pool.splice(position, 1)[0];
  const offers = [];
  const ordinarySlots = (milestone ? 2 : 3) - (frozen ? 1 : 0);
  if(specialRarity==='rare' && frozen?.tier!=='rare'){
    const rare=pool.filter(item=>item.tier==='rare');
    if(rare.length)offers.push(pool.splice(pool.indexOf(rare[weightedIndex(rare,rng)]),1)[0]);
  }
  while (offers.length < ordinarySlots) offers.push(pool.splice(weightedIndex(pool, rng), 1)[0]);
  if (milestone) {
    const rarity = cleared % 10 === 0 ? 'legendary' : (specialRarity ?? (rng() < BALANCE.milestoneLegendaryChance ? 'legendary' : 'cursed'));
    const specialPool = SPECIAL_REWARDS.filter(item => item.rarity === rarity && rewardEligible(item, heroId, ownedItems, cleared, consumables, defeatedBosses));
    const special = specialPool[weightedIndex(specialPool, rng)];
    offers.splice(Math.floor(rng() * (offers.length + 1)), 0, special);
  }
  if (frozen) offers.splice(lock.index, 0, frozen);
  return offers;
}

export class Run {
  constructor(heroId, rng = Math.random, observer = null) {
    if (!HEROES[heroId]) throw new Error('Неизвестный герой');
    this.mode='normal'; this.heroId = heroId;
    this.defeatedBosses = new Set();
    this.observer = observer;
    this.hero = { ...HEROES[heroId].stats, hp: HEROES[heroId].stats.maxHp, damageTakenMultiplier: 1, damageMultiplier: 1, enemyDamageMultiplier: 1, armorDamageRate: 0, criticalEvery: 0, criticalMultiplier: 1, lifeStealRate: HEROES[heroId].baseLifeSteal ?? 0, overhealToMaxHp: HEROES[heroId].overhealToMaxHp ?? false, hitsPerAttack: 1, secondHitScale: 1, evadeEvery: 0, incomingAttacks: 0 };
    this.effects = new ActiveEffects((type,entry,before)=>{if(type==='before-expire')return {...this.combatHero};this.clampEventHp();this.emitEffect('random_event_effect_expired',entry,{before,after:{...this.combatHero}});});
    this.randomEvents = new RandomEventManager(this, rng);
    this.scheduledHeroAttacks = 0;
    this.healingCarry = 0;
    this.lifeStealGrowth = 0;
    this.toyReadyFloor = 0;
    this.floorGrowth = 0;
    this.rng = rng;
    this.cleared = 0;
    this.items = [];
    this.banned = new Set();
    this.loanDebt = 0;
    this.activeSets = new Set();
    this.curseRefund = {};
    this.itemHealing = {};
    this.consumables = Object.fromEntries(REWARDS.filter(item => item.consumable).map(item => [item.id, item.consumable.startCount ?? 0]));
    this.consumablesUsed = {};
    this.consumableHealing = {};
    this.state = 'ready';
    this.offers = [];
    this.rewardVersion = 0;
    this.rerollsRemaining = 2;
    this.freezesRemaining = 1;
    this.rewardLock = null;
    this.pendingFreeze = null;
    this.activeLink = null;
    this.battleLink = null;
    this.rewardRarity = null;
    this.skippedFloor = false;
    this.bossHealing = 0;
    this.secondChanceUsed = false;
  }
  get elementCounts() { return countElements(this.items); }
  hasLink(id) {
    const link = LINKS.find(link => link.id === id);
    return Boolean(link && linkAvailable(link, this.elementCounts));
  }
  selectLink(id) {
    if (!this.hasLink(id)) return false;
    // Never touch the snapshot, attack clock or procs of a fight already underway.
    this.activeLink = id;
    return true;
  }
  resolveLink() {
    const counts = this.elementCounts;
    if (!LINKS.some(link => link.id === this.activeLink && linkAvailable(link, counts)))
      this.activeLink = LINKS.find(link => linkAvailable(link, counts))?.id ?? null;
  }
  get frozenId() { return this.rewardLock?.id ?? null; }
  canUnfreeze(index) {
    const lock = this.rewardLock;
    return Boolean(this.state === 'reward' && lock && lock.index === index && this.offers[index]?.id === lock.id);
  }
  canFreeze(index) {
    if (this.state !== 'reward' || this.fortuneReward || this.freezesRemaining < 1 || !Number.isInteger(index)) return false;
    const item = this.offers[index];
    return Boolean(item && REWARDS.includes(REWARD_BY_ID[item.id]) &&
      rewardEligible(item, this.heroId, this.items, this.cleared, this.consumables, this.defeatedBosses));
  }
  freeze(index, version = this.rewardVersion) {
    if (version !== this.rewardVersion || !this.canFreeze(index)) return false;
    this.rewardLock = { id: this.offers[index].id, index, carried: false };
    this.freezesRemaining--;
    this.rewardVersion++;
    return true;
  }
  unfreeze(index, version = this.rewardVersion) {
    if (version !== this.rewardVersion || !this.canUnfreeze(index)) return false;
    if (!this.rewardLock.carried) this.freezesRemaining++;
    this.rewardLock = null;
    this.rewardVersion++;
    return true;
  }
  get combatHero() {
    const h={...this.hero};h.maxHp=Math.max(1,Math.round(h.maxHp*this.effects.multiplier('maxHp')));
    if(this.items.includes('toxic-fang')) h.damageMultiplier*=.9;
    if(this.items.includes('spite-glove')) h.damageTakenMultiplier*=1.15;
    h.damageMultiplier*=this.magic?.damage??1;
    h.speed=Math.max(0.01,h.speed*this.effects.multiplier('speed'));if(this.heroId==='archer' && this.enemy?.heroAttackCycles>=10) h.speed*=1.1;
    h.speed*=this.magic?.speed??1;
    if(this.trial){
      h.speed*=this.trial.speed??1;
      h.damageMultiplier*=this.trial.outgoing??1;
      h.damageTakenMultiplier*=this.trial.incoming??1;
    }
    if(this.modifiers?.active==='speed') h.speed*=.75;
    if(this.modifiers?.active==='damage') h.damageMultiplier*=.75;
    h.damageMultiplier*=this.effects.multiplier('outgoing');h.damageTakenMultiplier*=this.effects.multiplier('incoming');h.criticalMultiplier*=this.effects.multiplier('critical');return h;
  }
  clampEventHp(){if(this.hero)this.hero.hp=Math.min(this.hero.hp,Math.max(1,Math.round(this.hero.maxHp*this.effects.multiplier('maxHp'))));}
  effectContext(entry,extra={}){const current=this.randomEvents?.current;return {eventId:'goblin_slot_machine',instanceId:entry.instanceId,floor:entry.spawnFloor??this.cleared,sloganId:entry.sloganId??(current?.instanceId===entry.instanceId?current.sloganId:null),status:'result',category:EFFECT_BY_ID[entry.id]?.category??null,effectId:entry.id,duration:{unit:entry.unit,remaining:entry.remaining},activeEffects:this.effects.snapshot(),...extra};}
  emitEffect(type,entry,extra={}){this.emit(type,this.effectContext(entry,extra));}
  eventItemPool(kind,floor=this.cleared){return [...REWARDS,...SPECIAL_REWARDS].filter(item=>(kind==='legendary'?item.rarity==='legendary':kind==='rare'?item.tier==='rare':item.tier==='rare'||item.rarity==='legendary')&&rewardEligible(item,this.heroId,this.items,floor,this.consumables, this.defeatedBosses));}
  drawEventOffers(kind,rng=this.rng){const pool=this.eventItemPool(kind),offers=[];while(pool.length&&offers.length<3)offers.push(pool.splice(weightedIndex(pool,rng),1)[0]);return offers;}
  applyEventResult(result,instanceId){
    if(result.effectId==='jackpot'){this.offers=(result.itemIds??[]).map(id=>[...REWARDS,...SPECIAL_REWARDS].find(x=>x.id===id)).filter(Boolean);this.rewardVersion++;this.state='event-reward';this.emit('achievement_candidate',{id:'beat_the_system',instanceId});return;}
    const def=EFFECT_BY_ID[result.effectId],before={...this.combatHero};const entry=this.effects.add(def.id,instanceId),p=def.params;entry.spawnFloor=this.randomEvents.current?.floor??this.cleared;entry.sloganId=this.randomEvents.current?.sloganId??null;
    if(p.commission)this.hero.hp=Math.max(1,Math.ceil(this.hero.hp*(1-p.commission)));
    this.clampEventHp();
    if(p.heal||p.fullHeal){const amount=Math.min(this.combatHero.maxHp-this.hero.hp,Math.round((p.fullHeal?this.combatHero.maxHp:p.heal*this.combatHero.maxHp)*this.healingMultiplier));this.hero.hp+=amount;if(amount)this.emit('healing',{amount,source:'reward'});}
    if(p.item){const reward=REWARDS.find(x=>x.id===result.itemId);if(reward&&this.eventItemPool('rare').some(x=>x.id===reward.id))this.applyReward(reward);}
    if(this.randomEvents.current)this.randomEvents.current.receipt={before,after:{...this.combatHero},itemId:result.itemId??null};
    this.emitEffect('random_event_effect_applied',entry,{before,after:{...this.combatHero},itemId:result.itemId??null});
  }
  get bonusRerolls(){return this.effects.get('random_mercy')?.remaining??0;}
  get availableRerolls(){return this.effects.has('random_hates_you')&&this.state==='reward'&&!this.isBoss?0:this.rerollsRemaining+this.bonusRerolls;}
  tryEventDeathSave(events){
    if(this.hero.hp<=0 && this.magic?.save){
      this.magic.save=false;
      const amount=Math.max(1,Math.round(this.combatHero.maxHp*.2*this.healingMultiplier));
      this.hero.hp=amount; events.push({type:'heal',amount,maxHpGrowth:0});
      this.emit('healing',{amount,source:'reward'});return;
    }
    const e=this.effects.get('subscription_necromancy');if(this.hero.hp>0||!e)return;const before={...this.combatHero};this.effects.use(e.id);const amount=Math.max(1,Math.round(this.combatHero.maxHp*0.2*this.healingMultiplier));this.hero.hp=amount;events.push({type:'heal',amount,maxHpGrowth:0});this.emit('healing',{amount,source:'reward'});this.emitEffect('random_event_effect_applied',e,{before,after:{...this.combatHero},triggered:true});}
  eventDamage(target,power,events){const amount=Math.min(target.hp,Math.max(0,Math.round(power)));if(!amount)return;target.hp-=amount;const from=target===this.enemy?'hero':'enemy';const event={type:'hit',from,damage:amount,absorbed:0,comboIndex:0,reflected:true,eventDamage:true};events.push(event);this.emit('hit',event);if(target===this.enemy)this.recoverEnemy(events);else {this.afterHeroDamage(this.hero.hp+amount,events);}}
  emit(type, detail = {}) {
    try { this.observer?.(type, detail, this); } catch { /* Observability cannot affect combat. */ }
  }
  get enemySpriteId() {
    return this.secondSprite && this.enemy.hp * 2 <= this.enemy.maxHp ? this.secondSprite : this.enemyId;
  }

  startFloor() {
    if (this.state !== 'ready') return false;
    this.skippedFloor = false;
    this.bossHealing = 0;
    this.floor = this.cleared + 1;
    this.floorGrowth = 0;
    this.isBoss = this.floor % 10 === 0;
    this.boss = bossForFloor(this.floor);
    if (this.boss?.lines) this.boss = {...this.boss, line: pick(this.boss.lines, Math.random)};
    if (this.boss?.otherQuotes) this.boss = {...this.boss, quote: pick([this.boss.quote, ...this.boss.otherQuotes], Math.random)};
    const template = this.boss ?? enemyForFloor(this.floor, this.rng, this.enemyRarity);
    this.enemyPresentation = { size: template.spriteSize ?? (this.isBoss ? 215 : 191), x: template.spriteX ?? (this.isBoss ? 254 : 274) };
    this.enemyId = template.id;
    this.secondSprite = template.secondSprite;
    this.enemyName = template.name;
    this.enemyAbility = template.ability ?? null;
    this.enemySkillName = template.skillName ?? '';
    this.enemyMechanic = template.mechanic ?? '';
    this.enemyUnlockFloor = template.minFloor ?? 1;
    this.enemyRarity = this.isBoss ? 'boss' : (template.rarity ?? 'common');
    this.enemy = { ...template.stats };
    this.enemy.damageMultiplier = this.hero.enemyDamageMultiplier;
    this.enemy.weakened = this.items.includes('bowel-curse');
    scaleEnemy(this.enemy, this.floor, this.isBoss, BALANCE);
    if (this.isBoss) {
      this.location = ALL_FLOORS.find(floor => floor.texture === this.boss.arena);
    } else {
      // Preserve the combat RNG draw count even when the location doesn't change.
      const roll = this.rng();
      const block = Math.floor((this.floor - 1) / 10);
      if (this.arenaBlock !== block) {
        if (!this.arenaBag?.length) this.arenaBag = [...FLOORS];
        const eligible = this.arenaBag.filter(arena => arena !== this.blockArena);
        const pool = eligible.length ? eligible : this.arenaBag;
        this.blockArena = pool[Math.floor(roll * pool.length)];
        this.arenaBag = this.arenaBag.filter(arena => arena !== this.blockArena);
        this.arenaBlock = block;
      }
      this.location = this.blockArena;
    }
    enterRoute(this);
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
    this.consoleDelays = 0;
    this.enemy.reflectionSpent = 0;
    this.enemy.mirrorGuard = false;
    this.enemy.pendingCounter = false;
    this.enemy.emergencyHealUsed = false;
    this.enemy.deathSaves = 0;
    if (this.boss?.skill === 'double-blessing') this.enemy.heroMaxHpAtStart = this.combatHero.maxHp;
    this.hero.incomingAttacks = 0;
    this.scheduledHeroAttacks = 0;
    this.clampEventHp();
    this.time = 0;
    this.status = newEffects(this.items);
    this.evolved = evolvedItems(this.items);
    this.armorReady = this.evolved.has('armor');
    this.wantedLevel = 0;
    this.starBonus = 0;
    this.hasStar = this.items.includes('sixth_star');
    this.wantedStart = this.boss?.skill === 'wanted_level' ? this.combatHero : null;
    this.modifiers=beginModifiers(this);
    this.resolveLink();
    this.battleLink = this.activeLink;
    this.guardSpent = false;
    this.shieldArmed = this.battleLink === 'shield' && this.hero.hp < this.combatHero.maxHp / 2;
    this.nextHero = (this.battleLink === 'lightning' ? .75 : 1) / this.combatHero.speed;
    this.nextEnemy = this.enemyAbility?.kind === 'ambush' ? 0 : 1 / this.enemy.speed;
    if(this.effects.has('bad_monday'))this.nextEnemy=0;
    else if(this.effects.has('third_eye')){this.nextHero=0;if(this.nextEnemy===0)this.nextEnemy=1/this.enemy.speed;}
    if (this.boss?.skill === 'console_optimization') this.consoleStart = this.combatHero;
    this.state = this.isBoss ? 'boss-intro' : 'battle';
  }
  revive() {
    if (this.state !== 'second-chance' || this.secondChanceUsed) return false;
    this.secondChanceUsed = true;
    this.hero.hp = this.combatHero.maxHp;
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
  updateStars(time, events) {
    if (this.wantedStart) {
      const level = Math.min(5, Math.floor((time + 1e-9) / 4));
      while (this.wantedLevel < level) events.push({type:'wanted', level:++this.wantedLevel});
    }
    if (this.hasStar) this.starBonus = Math.min(6, Math.floor((time + 1e-9) / 5)) * 5;
  }
  finishStars(result) {
    if (this.wantedStart) this.emit('wanted_result', {
      result, start:this.wantedStart, duration_ms:Math.round(this.time * 1000),
      wanted:this.wantedLevel, hero_hp:this.hero.hp, boss_hp:this.enemy.hp,
    });
    if (this.hasStar) this.emit('star_result', {bonus:this.starBonus});
    this.wantedStart = null;
    this.wantedLevel = this.starBonus = 0;
    this.hasStar = false;
  }
  tick(seconds) {
    if (this.state !== 'battle' || !Number.isFinite(seconds) || seconds <= 0) return [];
    const target = this.time + seconds;
    const events = [];
    while (this.state === 'battle') {
      const patchAt=this.modifiers?.next ?? Infinity;
      const attackAt=Math.min(this.nextHero,this.nextEnemy);
      const epsilon=this.modifiers?.next ? 1e-10 : 0;
      if (this.status.next <= Math.min(target,attackAt,patchAt)) {
        this.time=this.status.next;
        this.updateStars(this.time,events);
        pulse(this,events);
        if (!this.enemy.hp){ this.completeFloor(); events.push({type:this.state}); }
        continue;
      }
      if (patchAt<=attackAt+epsilon && patchAt<=target+epsilon) {
        this.time=patchAt;
        installPatch(this,events);
        continue;
      }
      if (attackAt>target+epsilon) break;
      const fromHero = this.nextHero <= this.nextEnemy;
      this.time = fromHero ? this.nextHero : this.nextEnemy;
      this.updateStars(this.time, events);
      if (fromHero) {this.nextHero += 1 / this.combatHero.speed;this.scheduledHeroAttacks++;if(this.effects.param('skipEvery')&&this.scheduledHeroAttacks%this.effects.param('skipEvery')===0){events.push({type:'attack-skipped'});continue;}}
      else this.nextEnemy += 1 / (this.enemy.speed * this.status.rate);
      const doubleBlessing = !fromHero && this.boss?.skill === 'double-blessing' && (this.enemy.attacks + 1) % 2 === 0;
      const tenth = fromHero && (this.enemy.heroAttackCycles+1)%10===0;
      const extraStrike = tenth ? Number(this.evolved.has('hustle-socks')) + Number(this.activeSets.has('coder')) : 0;
      const hits = fromHero ? extraStrike + this.hero.hitsPerAttack + (this.magic?.multi && this.rng()<this.magic.multi ? 1 : 0) : doubleBlessing ? 2 : 1;
      for (let index = 0; index < hits && this.state === 'battle'; index++) this.strike(fromHero, events, index + 1, hits);
    }
    if (this.state === 'battle') this.updateStars(target, events);
    this.time = target;
    return events;
  }
  strike(fromHero, events, comboIndex = 1, cycleHits=this.hero.hitsPerAttack) {
    const attacker = fromHero ? this.combatHero : this.enemy;
    const defender = fromHero ? this.enemy : this.combatHero;
    const ability = this.enemyAbility;
    if (fromHero) {
      this.enemy.incomingAttacks++;
      if (comboIndex === 1) {
        this.enemy.heroAttackCycles++;
        if (this.heroId === 'archer' && this.enemy.heroAttackCycles === 10) {
          this.nextHero -= (1 - 1 / 1.1) / attacker.speed;
        }
        if (this.boss?.skill === 'console_optimization' && this.enemy.heroAttackCycles % 3 === 0) {
          this.nextHero += 0.6;
          this.consoleDelays++;
          events.push({type: 'console-delay'});
        }
        this.enemy.reflectionSpent = 0;
        this.enemy.mirrorGuard = ability?.kind === 'mirror' && this.enemy.heroAttackCycles % ability.every === 0;
        this.enemy.pendingCounter = ability?.kind === 'counter' && this.enemy.heroAttackCycles % ability.every === 0;
      }
    } else { if (comboIndex === 1) this.enemy.attacks++; this.hero.incomingAttacks++; }
    const dodged = fromHero && this.boss?.skill === 'fifth-dodge' && this.enemy.incomingAttacks % 5 === 0;
    const masked = !fromHero && this.hero.evadeEvery > 0 && this.hero.incomingAttacks % this.hero.evadeEvery === 0;
    const guaranteed = fromHero && this.hero.criticalEvery > 0 && this.enemy.incomingAttacks % this.hero.criticalEvery === 0;
    const critical = guaranteed || Boolean(fromHero && this.magic?.crit && this.rng()<this.magic.crit)
      || (fromHero && this.evolved.has('argument-fork') && this.rng()<.05);
    const blessing = !fromHero && this.boss?.skill === 'double-blessing';
    const scale = blessing && this.enemy.attacks % 2 === 0 ? this.boss.doubleHitScale : 1;
    const effectiveAttacker = blessing ? { ...attacker, attack: (attacker.attack + this.enemy.heroMaxHpAtStart * this.boss.heroHpRate) * scale } : attacker;
    const piercing = fromHero && this.heroId === 'mage' && this.enemy.heroAttackCycles % 3 === 0;
    const bonus = fromHero ? this.starBonus / 100 : this.wantedLevel / 10;
    const direct = bonus ? {...effectiveAttacker, damageMultiplier: (effectiveAttacker.damageMultiplier ?? 1) * (1 + bonus)} : effectiveAttacker;
    const armorScale = piercing ? 0 : fromHero && this.evolved.has('axe') ? .9 : 1;
    let hit = damage(direct, {...defender, defense:defender.defense*armorScale});
    if (fromHero && this.heroId === 'barbarian' && attacker.hp < attacker.maxHp * .35) hit = Math.round(hit * 1.2);
    if (critical) hit = Math.max(1,Math.round(hit*(guaranteed?this.combatHero.criticalMultiplier:2*this.effects.multiplier('critical'))));
    const bonusHit = comboIndex > this.hero.hitsPerAttack && comboIndex <= cycleHits;
    if (fromHero && comboIndex > 1 && !bonusHit) hit = Math.max(1, Math.round(hit * this.hero.secondHitScale));
    const heavy = !fromHero && this.boss?.skill === 'heavy-strike' && this.enemy.attacks % 3 === 0;
    if (heavy) hit = Math.max(1, Math.round(hit * 1.6));
    if (fromHero && this.enemy.mirrorGuard) hit = Math.max(1, Math.round(hit * ability.damageScale));
    if(this.time>this.status.expires) this.status.fire=0;
    if (fromHero && this.status.fire && this.status.owned.has('reverse-extinguisher')) hit=Math.round(hit*1.2);
    if (!fromHero && this.status.poison>=5 && this.status.owned.has('toxic-cloud')) hit=Math.max(1,Math.round(hit*.85));
    if (dodged || masked) hit = 0;
    const evaded = !fromHero && this.evadeHit(hit);
    if (!fromHero) hit = evaded ? 0 : this.guardHit(hit);
    const absorbed = fromHero ? Math.min(this.enemy.shield, hit) : 0;
    if (fromHero) this.enemy.shield -= absorbed;
    let hpDamage = hit - absorbed;
    if (fromHero && hpDamage>0 && this.enemyRarity==='common' && this.status.owned.has('last-argument') && defender.hp-hpDamage<defender.maxHp*.15) hpDamage=defender.hp;
    const actualDamage = Math.min(defender.hp, hpDamage);
    defender.hp = Math.max(0, defender.hp - hpDamage);
    if(!fromHero)this.hero.hp=defender.hp;
    events.push({ type: 'hit', from: fromHero ? 'hero' : 'enemy', damage: actualDamage, piercing, absorbed, heavy, critical, dodged: dodged || evaded, masked, comboIndex });
    this.emit('hit', events.at(-1));
    if (fromHero) {
      this.recoverEnemy(events);
      if (actualDamage > 0 && this.hero.lifeStealRate > 0) this.leech(actualDamage, events);
      if (this.battleLink === 'breath' && comboIndex === 1 && this.enemy.heroAttackCycles === 3) {
        const max = this.combatHero.maxHp;
        const amount = Math.min(max - this.hero.hp, Math.max(1, Math.round(max * .03 * this.healingMultiplier)));
        if (amount > 0) {
          this.hero.hp += amount;
          if (this.hero.hp === max && !this.hero.overhealToMaxHp) this.healingCarry = 0;
          events.push({type: 'heal', amount, maxHpGrowth: 0});
          this.emit('healing', {amount, source: 'reward'});
        }
      }
      // Armor can return damage even on a killing hit, but never returns overkill.
      if (ability?.kind === 'thorns' && actualDamage > 0) {
        const raw = Math.min(Math.max(0, this.enemy.attack - this.enemy.reflectionSpent), actualDamage * ability.rate);
        this.enemy.reflectionSpent += raw;
        if (raw > 0) this.enemyReaction(raw, events, true);
      }
    }
    if(fromHero&&actualDamage>0&&this.effects.param('boomerang'))this.eventDamage(this.hero,actualDamage*this.effects.param('boomerang'),events);
    if(!fromHero){this.afterHeroDamage(this.hero.hp+actualDamage,events);if(actualDamage>0&&this.effects.param('reflection'))this.eventDamage(this.enemy,actualDamage*this.effects.param('reflection'),events);}
    if (this.state==='battle' && actualDamage>0 && this.enemy.hp>0 && this.hero.hp>0) onDamage(this,events,fromHero,actualDamage);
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
    if (fromHero && comboIndex >= cycleHits && this.state === 'battle') {
      if (this.enemy.pendingCounter || this.enemy.mirrorGuard) {
        const power = this.enemy.attack * (this.enemy.pendingCounter ? ability.scale : 1);
        this.enemy.pendingCounter = false; this.enemy.mirrorGuard = false;
        this.enemyReaction(power, events);
        // The counter replaces the nearest ordinary enemy attack.
        this.nextEnemy = this.time + 1 / (this.enemy.speed * this.status.rate);
        if (this.hero.hp === 0) this.finishHeroDefeat(events);
      }
    }
  }
  finishCombatStats(result) {
    finishModifiers(this,result);
    this.finishStars(result);
    if (!this.consoleStart) return;
    this.emit('console_result', {result, start:this.consoleStart, duration_ms:Math.round(this.time*1000),
      attacks:this.enemy.heroAttackCycles, triggers:this.consoleDelays, delay_ms:this.consoleDelays*600,
      hero_hp:this.hero.hp, boss_hp:this.enemy.hp});
    this.consoleStart = null;
    this.consoleDelays = this.enemy.heroAttackCycles = this.nextHero = 0;
  }
  finishHeroDefeat(events) {
    this.finishCombatStats('loss');
    this.effects.advance('battles');
    this.state = this.secondChanceUsed ? 'defeat' : 'second-chance';
    events.push({ type: this.state });
    if (this.state === 'defeat') this.emit('defeat', { reason: 'death' });
  }
  evadeHit(hit) {
    return hit > 0 && this.evolved.has('boots') && this.rng()<.05;
  }
  guardHit(hit) {
    if (hit > 0 && this.armorReady) {
      this.armorReady=false;
      hit=Math.ceil(hit*.8);
    }
    if (hit <= 0 || this.guardSpent || !(this.battleLink === 'stone' || this.shieldArmed)) return hit;
    this.guardSpent = true;
    return Math.max(1, Math.round(hit * (this.battleLink === 'stone' ? .75 : .65)));
  }
  afterHeroDamage(before, events) {
    // A crossing hit is never reduced by its own trigger. Reflects can arm but not spend a shield.
    if (this.battleLink === 'shield' && !this.guardSpent && this.hero.hp < this.combatHero.maxHp / 2)
      this.shieldArmed = true;
    this.tryToy(before, events);
    this.tryEventDeathSave(events);
  }
  tryToy(before, events) {
    const max = this.combatHero.maxHp;
    if (this.hero.hp <= 0 || before < max * .2 || this.hero.hp >= max * .2 ||
        this.floor < this.toyReadyFloor || !this.items.includes('favorite-toy')) return;
    const amount = Math.min(max - this.hero.hp, Math.round(max * .25 * this.healingMultiplier));
    if (amount <= 0) return;
    this.toyReadyFloor = this.floor + 11;
    this.hero.hp += amount;
    events.push({type:'heal', amount, toy:true});
    this.emit('healing', {amount, source:'reward', itemId:'favorite-toy'});
  }
  enemyReaction(power, events, reflected = false) {
    // Direct resolution deliberately avoids strike(): no recursion or vampirism.
    this.hero.incomingAttacks++;
    if (!reflected) this.enemy.attacks++;
    const masked = this.hero.evadeEvery > 0 && this.hero.incomingAttacks % this.hero.evadeEvery === 0;
    let hit = masked ? 0 : damage({attack:power, damageMultiplier:this.enemy.damageMultiplier}, this.combatHero);
    const evaded = !reflected && this.evadeHit(hit);
    if (!reflected) hit = evaded ? 0 : this.guardHit(hit);
    const actualDamage = Math.min(this.hero.hp, hit);
    this.hero.hp = Math.max(0, this.hero.hp - hit);
    const event = {type:'hit', from:'enemy', damage:actualDamage, absorbed:0, heavy:false, critical:false, dodged:evaded, masked, comboIndex:1, reflected, counter:!reflected};
    events.push(event); this.emit('hit', event);this.afterHeroDamage(this.hero.hp+actualDamage,events);
    if(!reflected&&actualDamage>0&&this.effects.param('reflection')){this.eventDamage(this.enemy,actualDamage*this.effects.param('reflection'),events);if(this.hero.hp>0&&this.enemy.hp===0){this.completeFloor();events.push({type:this.state});}}
  }
  recoverEnemy(events) {
    checkEditions(this,events);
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
    return (this.items.includes('hell-stove') ? 0.8 : 1)*(this.trial?.healing??1)*(this.items.includes('odd-bandage') ? 1.1 : 1)*(this.state === 'battle' && this.enemyAbility?.kind === 'healing-suppression' ? this.enemyAbility.multiplier : 1)*this.effects.multiplier('healing')*(this.modifiers?.active==='healing' ? .5 : 1);
  }
  get lifeStealBlocked() {
    return this.effects.has('dry_law') || (this.boss?.skill === 'no-life-steal' && ['boss-intro', 'battle', 'second-chance'].includes(this.state));
  }
  useConsumable(id) {
    const item = REWARDS.find(item => item.id === id && item.consumable);
    if (!item || this.state !== 'battle' || this.hero.hp <= 0 || this.hero.hp >= this.combatHero.maxHp || !(this.consumables[id] > 0)) return 0;
    const healed = Math.min(Math.round(this.combatHero.maxHp * item.consumable.healRate * this.healingMultiplier), this.combatHero.maxHp - this.hero.hp);
    if (healed <= 0) return 0;
    this.consumables[id]--;
    this.hero.hp += healed;
    this.consumablesUsed[id] = (this.consumablesUsed[id] ?? 0) + 1;
    this.consumableHealing[id] = (this.consumableHealing[id] ?? 0) + healed;
    if (this.hero.hp >= this.combatHero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
    this.emit('healing', { amount: healed, source: 'flask' });
    return healed;
  }
  leech(actualDamage, events) {
    if (this.lifeStealBlocked) return;
    if (this.hero.hp >= this.combatHero.maxHp && !this.hero.overhealToMaxHp) { this.healingCarry = 0; return; }
    this.healingCarry += actualDamage * this.hero.lifeStealRate * this.healingMultiplier;
    const whole = Math.floor(this.healingCarry + 1e-9);
    this.healingCarry = Math.max(0, this.healingCarry - whole);
    const healed = Math.min(whole, this.combatHero.maxHp - this.hero.hp);
    const growth = this.hero.overhealToMaxHp ? Math.min(2 - this.floorGrowth, whole - healed) : 0;
    this.floorGrowth += growth;
    if (growth > 0) { this.hero.maxHp += growth/this.effects.multiplier('maxHp'); this.lifeStealGrowth += growth; }
    if (healed + growth > 0) { this.hero.hp += healed + growth; events.push({ type: 'heal', amount: healed + growth, maxHpGrowth: growth }); }
    if (healed + growth > 0) this.emit('healing', { amount: healed, growth, source: 'life_steal' });
    if (this.hero.hp >= this.combatHero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
  }
  completeFloor(skipped = false) {
    if (this.state === 'reward') return false;
    this.finishCombatStats(skipped ? 'skip' : 'win');
    if (this.isBoss && !skipped && this.enemy.hp === 0) this.defeatedBosses.add(this.enemyId);
    this.cleared++;
    if(this.mode==='normal' && this.isBoss && !skipped && this.enemy.hp===0 && this.cleared%50===0 && this.cleared> (this.lastCodeFloor??0))
      this.pendingCode=this.lastCodeFloor=this.cleared;
    this.skippedFloor = skipped;
    this.bossHealing = this.isBoss && !skipped ? Math.min(Math.round(this.combatHero.maxHp * 0.25 * this.healingMultiplier), this.combatHero.maxHp - this.hero.hp) : 0;
    this.hero.hp += this.bossHealing;
    if (this.bossHealing) this.emit('healing', { amount: this.bossHealing, source: 'boss' });
    if (this.hero.hp >= this.combatHero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
    if(!skipped && this.activeSets.has('snack')){
      const max=this.combatHero.maxHp;
      const amount=Math.min(max-this.hero.hp,Math.round(max*.03*this.healingMultiplier));
      if(amount>0){
        this.hero.hp+=amount;
        this.emit('healing',{amount,source:'reward'});
        if(this.hero.hp===max && !this.hero.overhealToMaxHp)this.healingCarry=0;
      }
    }
    if(!skipped)this.effects.advance('battles');
    this.effects.advance('floors');
    this.state = 'reward';
    this.rewardVersion++;
    const loan = !this.isBoss && this.loanDebt > 0;
    const debt = loan || (!this.isBoss && this.effects.has('magic_debt'));
    this.fortuneReward = !this.isBoss && this.effects.has('fortune_smile') && !debt;
    // Debt skips this choice. Fortune replaces all slots. Neither uses up a carried card.
    const lock = !debt && !this.fortuneReward ? this.pendingFreeze : null;
    if(this.elite && !skipped)this.routeReward=this.rng()<.25 || !this.eventItemPool('rare').length?'legendary':'rare';
    this.offers = rewardOffers(this.cleared, this.rng, this.items, this.heroId, this.routeReward, this.consumables, this.defeatedBosses, lock, this.banned);
    if (lock) {
      this.pendingFreeze = null;
      if (this.offers[lock.index]?.id === lock.id) this.rewardLock = lock;
    }
    if(this.fortuneReward)this.offers=this.drawEventOffers('enhanced');
    this.rewardRarity = this.routeReward ?? this.offers.find(item => item.rarity)?.rarity ?? null;
    this.emit('floor_cleared', { skipped });
    if (debt) {
      if (loan) this.loanDebt--;
      else this.effects.use('magic_debt');
      this.consumeOrdinaryReward();
      this.offers = [];
      this.state = 'ready';
      this.emit('reward_skipped',{source:loan ? 'loan' : 'magic_debt'});
    }
  }
  rerollRewards(version = this.rewardVersion) {
    if (this.state !== 'reward' || this.availableRerolls <= 0 || version !== this.rewardVersion) return false;
    const previous = new Set(this.offers.map(item => item.id));
    const next = this.fortuneReward?this.drawEventOffers('enhanced'):rewardOffers(this.cleared, this.rng, this.items, this.heroId, this.rewardRarity, this.consumables, this.defeatedBosses, this.rewardLock, this.banned);
    // A fixed or unlucky RNG must still produce a different set, without a retry loop.
    if (next.every(item => previous.has(item.id))) {
      const replacements = (this.fortuneReward?this.eventItemPool('enhanced'):REWARDS).filter(item => !this.banned.has(item.id) && rewardEligible(item, this.heroId, this.items, this.cleared, this.consumables, this.defeatedBosses) && !previous.has(item.id) && !next.some(other => other.id === item.id));
      if (!replacements.length) return false;
      const slot = next.findIndex(item => !item.rarity && item.id !== this.frozenId && !(this.routeReward==='rare' && item.tier==='rare' && next.filter(i=>i.tier==='rare').length===1));
      if (slot < 0 && !this.fortuneReward) return false;
      next[Math.max(0,slot)] = replacements[weightedIndex(replacements, this.rng)];
    }
    this.offers = next;
    if(this.bonusRerolls)this.effects.use('random_mercy');else this.rerollsRemaining--;
    this.rewardVersion++;
    this.emit('rerolled');
    return true;
  }
  consumeOrdinaryReward(){if(this.effects.has('random_hates_you'))this.effects.use('random_hates_you');}
  removeGear(item) {
    const index = this.items.lastIndexOf(item.id);
    if (index < 0) return;
    // Preserve all later percentage modifiers and non-item stat bonuses.
    const contribution = (waiveFirst) => {
      let value = 0;
      const seen = new Set();
      for (const id of this.items) {
        for (const effect of rewardEffects(REWARD_BY_ID[id])) {
          if (waiveFirst && effect.curse && !seen.has(id)) continue;
          if (effect.stat === item.stat) value = rewardStatValue(effect,value,!seen.has(id));
        }
        seen.add(id);
      }
      return value;
    };
    const waived = this.activeSets.has(contract.id);
    const pending = item.stat in this.curseRefund;
    const before = contribution(waived);
    const beforeWaived = pending ? contribution(true) : 0;
    this.items.splice(index,1);
    const lost = before - contribution(waived);
    this.hero[item.stat] -= lost;
    if (pending) this.curseRefund[item.stat] += lost - (beforeWaived - contribution(true));
    this.resolveLink();
  }
  applyReward(reward){const id=reward.id;
    if (reward.consumable) this.consumables[id] = (this.consumables[id] ?? 0) + 1;
    const effects = rewardEffects(reward);
    for (const effect of effects) {
      if (effect.stat === 'hp') {
        const healed = Math.min(Math.round(rewardHealing(effect, this.combatHero.maxHp)*this.healingMultiplier), this.combatHero.maxHp - this.hero.hp);
        this.hero.hp += healed;
        this.itemHealing[id] = (this.itemHealing[id] ?? 0) + healed;
        if (healed) this.emit('healing', { amount: healed, source: 'reward' });
        continue;
      }
      const first = !this.items.includes(id);
      const stat = effect.stat;
      const current = this.hero[stat];
      const firstBonus = first && !(id === 'counts-gift' && this.hero.overhealToMaxHp);
      const next = rewardStatValue(effect, current, firstBonus);
      // Track the difference without the first penalty. Later copies still multiply
      // and round both values, while unrelated additive bonuses keep the same delta.
      if (first && effect.curse && contract.items.includes(id)) {
        this.curseRefund[stat] = current - next;
      } else if (stat in this.curseRefund && effect.multiply !== undefined) {
        this.curseRefund[stat] = rewardStatValue(effect, current + this.curseRefund[stat], firstBonus) - next;
      }
      this.hero[stat] = next;
    }
    this.items.push(id);
    checkSets(this.items, this.activeSets, set => {
      // Restore before clamping HP if the boots are the last piece.
      if (set.id === contract.id) {
        for (const [stat, delta] of Object.entries(this.curseRefund)) this.hero[stat] += delta;
        this.curseRefund = {};
      }
      this.emit('set_completed', set);
    });
    this.hero.maxHp = Math.max(1, this.hero.maxHp);
    this.clampEventHp();
    if (this.hero.hp >= this.combatHero.maxHp && !this.hero.overhealToMaxHp) this.healingCarry = 0;
    if (!this.activeLink) this.resolveLink();
  }
  chooseReward(id, version = this.rewardVersion) {
    if (!['reward','event-reward'].includes(this.state) || version !== this.rewardVersion) return false;
    const reward = this.offers.find(item => item.id === id);
    if (!reward) return false;
    if (!rewardEligible(reward, this.heroId, this.items, this.cleared || Infinity, this.consumables, this.defeatedBosses)) return false;
    const eventReward=this.state==='event-reward',beforeEventReward={...this.combatHero};
    this.applyReward(reward);
    if ((reward.rarity ?? reward.tier ?? 'common') === 'common' &&
        !reward.unique && this.items.includes('reissue-scroll') && this.rng() < 0.25) {
      this.applyReward(reward);
    }
    if (!eventReward && this.rewardLock) {
      if (!this.rewardLock.carried && this.rewardLock.id !== id)
        this.pendingFreeze = { ...this.rewardLock, carried: true };
      this.rewardLock = null;
    }
    if(!eventReward&&!this.isBoss){if(this.fortuneReward)this.effects.remove('fortune_smile');this.consumeOrdinaryReward();}
    this.offers = [];
    this.state = 'ready';
    if(eventReward){this.randomEvents.current.status='completed';this.randomEvents.emit('random_event_effect_applied',{itemId:reward.id,before:beforeEventReward,after:{...this.combatHero}});}
    if (reward.skipFloor) {
      if(this.cleared===20 && !this.path)this.deferredPath=true;
      this.startFloor();
      this.enemy.hp = 0;
      this.completeFloor(true);
    }
    return true;
  }
}
