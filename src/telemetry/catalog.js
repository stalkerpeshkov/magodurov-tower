import { codes } from '../secrets.js';
import { HEROES, ALL_REWARDS, ENEMIES, BOSSES, SPECIAL_BOSSES, ALL_FLOORS } from '../data.js';

// IDs are part of the telemetry contract: renaming display text must not rename IDs.
export const telemetryCatalog = {
  spellRanks: Object.fromEntries(codes.map(({id,rank}) => [id, rank])),
  heroes: Object.keys(HEROES),
  items: ALL_REWARDS.map(x => x.id),
  enemies: [...ENEMIES, ...BOSSES, ...SPECIAL_BOSSES].map(x => x.id),
  bosses: [...BOSSES, ...SPECIAL_BOSSES].map(x => x.id),
  locations: ALL_FLOORS.map(x => x.texture),
  equipment: {
    barbarian: ['starter-rusty-axe', 'starter-worn-chest'],
    mage: ['starter-crackling-staff', 'starter-spellbook'],
    archer: ['starter-compound-bow', 'starter-bathrobe'],
    succubus: ['starter-selfie-stick', 'starter-succubus-corset'],
  },
};

export const HERO_FIELDS = ['hp', 'maxHp', 'attack', 'defense', 'speed', 'damageTakenMultiplier', 'damageMultiplier', 'enemyDamageMultiplier', 'armorDamageRate', 'criticalEvery', 'criticalMultiplier', 'lifeStealRate', 'hitsPerAttack', 'secondHitScale', 'evadeEvery', 'overhealToMaxHp'];
export const COUNTERS = ['damage_dealt', 'damage_taken', 'shield_absorbed', 'healing', 'life_steal_healing', 'reward_healing', 'flask_healing', 'boss_healing', 'max_hp_growth', 'revive_healing', 'hero_attacks', 'enemy_attacks', 'hero_hits', 'enemy_hits', 'hero_dodges', 'enemy_dodges', 'rerolls', 'boss_skips', 'floors_skipped', 'revives'];
export const ENEMY_COUNTERS = ['encounters', 'defeated', 'skipped', 'damage_dealt', 'damage_taken', 'hero_hits', 'enemy_hits'];
export const FINISH_REASONS = ['death', 'declined_revive', 'retreat', 'menu_exit', 'restarted', 'abandoned'];
export const RUN_STATES = ['ready', 'battle', 'boss-intro', 'reward', 'second-chance', 'defeat', 'random-event', 'event-reward'];
