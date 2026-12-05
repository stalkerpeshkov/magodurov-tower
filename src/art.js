import { HEROES, ENEMIES, BOSSES, FLOORS } from './data.js';

export const CHARACTER_IDS = [...new Set([...Object.keys(HEROES), ...ENEMIES.map(enemy => enemy.id), ...BOSSES.map(boss => boss.id)])];
export const ENVIRONMENT_IDS = ['tower-courtyard', ...new Set(FLOORS.map(floor => floor.texture))];
export const artUrl = id => `${import.meta.env.BASE_URL}art/${id}.png${id === 'sarcastic-kim' ? '?v=3' : id === 'barbarian' ? '?v=2' : ''}`;
