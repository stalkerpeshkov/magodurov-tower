import test from 'node:test';
import assert from 'node:assert/strict';
import { guides } from '../src/guide.js';
import { ALL_REWARDS, ENEMIES, HEROES, BOSSES, SPECIAL_BOSSES, bossForFloor } from '../src/data.js';
import { evolutions } from '../src/evolutions.js';

const ids = entries=>entries.map(e=>e.id).sort();
test('Справочники содержат все игровые записи без дублей',()=>{
  const tabs=guides.encyclopedia.tabs;
  assert.deepEqual(ids(tabs.Предметы),ids(ALL_REWARDS));
  assert.deepEqual(ids(tabs.Герои),Object.keys(HEROES).sort());
  assert.deepEqual(ids(tabs.Эволюции),Object.keys(evolutions).sort());
  assert.deepEqual(ids(Object.values(guides.bestiary.tabs).flat()),ids([...ENEMIES,...BOSSES,...SPECIAL_BOSSES]));
  for(const e of tabs.Предметы){
    assert.ok(e.kind && e.effect);
    if(e.requiresBoss) assert.ok(SPECIAL_BOSSES.some(b=>b.id===e.requiresBoss));
    if(e.requiresItem) assert.ok(ALL_REWARDS.some(i=>i.id===e.requiresItem));
  }
});

test('Этажи боссов совпадают с расписанием боёв, базовые характеристики не изменены',()=>{
  for(const e of guides.bestiary.tabs.Боссы){
    assert.equal(bossForFloor(e.floor).id,e.id);
    assert.notEqual(e.stats,bossForFloor(e.floor).stats);
    for(let floor=10;floor<e.floor;floor+=10) assert.notEqual(bossForFloor(floor).id,e.id);
  }
});
