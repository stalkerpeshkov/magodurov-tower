import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom } from '../src/game.js';
import { FLOORS, bossForFloor } from '../src/data.js';

test('one ordinary arena per ten-floor block, every arena rotates in without consecutive repeats', () => {
  const run = new Run('barbarian', seededRandom(735));
  const blockArenas = [];
  for (let floor = 1; floor <= FLOORS.length * 10 + 1; floor++) {
    run.state = 'ready';
    run.cleared = floor - 1;
    assert.equal(run.startFloor(), true);
    if (floor % 10 === 0) assert.equal(run.location.texture, bossForFloor(floor).arena);
    else if (floor % 10 === 1) blockArenas.push(run.location.texture);
    else assert.equal(run.location.texture, blockArenas.at(-1));
  }
  assert.equal(new Set(blockArenas.slice(0, FLOORS.length)).size, FLOORS.length);
  assert.notEqual(blockArenas.at(-1), blockArenas.at(-2));
});
