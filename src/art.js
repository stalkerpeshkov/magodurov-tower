import { HEROES, ENEMIES, BOSSES, SPECIAL_BOSSES, ALL_FLOORS } from './data.js';

export const CHARACTER_IDS = [...new Set([...Object.keys(HEROES), ...ENEMIES.flatMap(e => e.secondSprite ? [e.id, e.secondSprite] : [e.id]), ...[...BOSSES, ...SPECIAL_BOSSES].map(boss => boss.id)])];
export const ENVIRONMENT_IDS = ['tower-courtyard', ...new Set(ALL_FLOORS.map(floor => floor.texture))];
export const artUrl = (id, extension = 'png') => `${import.meta.env.BASE_URL}art/${id}.${extension}${id === 'sarcastic-kim' ? '?v=3' : id === 'barbarian' ? '?v=2' : ''}`;
