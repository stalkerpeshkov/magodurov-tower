export const ELEMENTS = { lightning: 'Молния', stone: 'Камень', life: 'Жизнь' };

const tags = new Map([
  ['hustle-socks', 'lightning'], ['archmage-boots', 'lightning'], ['debtor-boots', 'lightning'],
  ['armor', 'stone'], ['confidence-pot', 'stone'], ['paladin-shield', 'stone'],
  ['potion', 'life'], ['feast', 'life'], ['suspicious-broth', 'life'], ['elven-bread', 'life'],
]);

export const elementFor = itemId => tags.get(itemId) ?? null;

// Order breaks ties only when no previously selected link is available.
export const LINKS = [
  { id: 'lightning', name: 'Молния', elements: ['lightning', 'lightning'],
    description: 'Время до первой атаки героя −25%.' },
  { id: 'stone', name: 'Камень', elements: ['stone', 'stone'],
    description: 'Урон от первого прямого удара врага −25%.' },
  { id: 'breath', name: 'Второе дыхание', elements: ['life', 'lightning'],
    description: 'Третья атака героя восстанавливает 3% максимума HP.' },
  { id: 'shield', name: 'Живой щит', elements: ['life', 'stone'],
    description: 'Раз за бой при HP ниже 50%: −35% урона от следующего прямого удара.' },
];

// The run's reward history retains instant heals and consumed items.
export function countElements(items) {
  const counts = { lightning: 0, stone: 0, life: 0 };
  for (const id of new Set(items)) {
    const tag = elementFor(id);
    if (tag) counts[tag]++;
  }
  return counts;
}

export function linkAvailable({elements: [a, b]}, counts) {
  return a === b ? counts[a] >= 2 : counts[a] >= 1 && counts[b] >= 1;
}
