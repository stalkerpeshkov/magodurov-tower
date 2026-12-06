import test from 'node:test';
import assert from 'node:assert/strict';
import { heroAtOffset, heroSelection } from '../src/hero-selection.js';
import { HEROES } from '../src/data.js';

test('карусель переключается по кругу в обе стороны при любом числе героев', () => {
  const ids = ['barbarian', 'mage', 'third', 'fourth'];
  assert.equal(heroAtOffset(ids, 'barbarian', -1), 'fourth');
  assert.equal(heroAtOffset(ids, 'fourth', 1), 'barbarian');
  assert.equal(heroAtOffset(ids, 'mage', 1), 'third');
  assert.equal(heroAtOffset(['only'], 'only', 1), 'only');
  assert.equal(heroAtOffset([], 'unknown', 1), null);
});

test('отрисовывается только выбранный герой с его экипировкой и счётчиком', () => {
  const html = heroSelection({ heroes: HEROES, selected: 'mage', back: '', icon: id => `<img data-image="${id}"/>`, itemIcon: id => `<i data-item="${id}"></i>` });
  assert.equal((html.match(/data-hero=/g) ?? []).length, 1);
  assert.ok(html.includes('data-hero="mage"'));
  assert.ok(html.includes('Трещащий посох'));
  assert.ok(html.includes('data-item="book"'));
  assert.ok(!html.includes('Ржавый топор'));
  assert.ok(html.includes('aria-label="Профессор Пыхтин, герой 2 из 4"'));
});

test('новый герой попадает в карусель из данных, для единственного нет стрелок', () => {
  const hero = { ...HEROES.barbarian, id: 'third', name: 'Третий', equipment: ['Особый меч'], equipmentIcons: ['axe'] };
  const args = { selected: 'third', back: '', icon: () => '', itemIcon: () => '' };
  const html = heroSelection({ ...args, heroes: { ...HEROES, third: hero } });
  assert.ok(html.includes('aria-label="Третий, герой 5 из 5"'));
  assert.ok(html.includes('Особый меч'));
  const single = heroSelection({ ...args, heroes: { third: hero } });
  assert.ok(!single.includes('data-action="hero-next"'));
  assert.ok(!single.includes('data-action="hero-prev"'));
});
