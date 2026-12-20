import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, seededRandom, rewardEligible } from '../src/game.js';
import { REWARD_BY_ID, REWARDS, SPECIAL_REWARDS } from '../src/data.js';

const scroll = REWARD_BY_ID['reissue-scroll'];
function choose(r, item) {
  r.state='reward';
  r.offers=[item];
  r.cleared=81;
  assert.ok(r.chooseReward(item.id));
}
test('Reissue requires a real Todd victory and cannot stack',()=>{
  for (const skipped of [true,false]) {
    const r=new Run('barbarian',seededRandom(42));
    r.cleared=79;
    r.startFloor();
    r.beginBossFight();
    r.enemy.hp=0;
    r.completeFloor(skipped);
    assert.equal(r.eventItemPool('legendary').includes(scroll),!skipped);
    if (!skipped) {
      choose(r,scroll);
      assert.ok(!r.eventItemPool('legendary').includes(scroll));
    }
  }
});
test('Reissue copies stackable commons once, never unique items or other rarities',()=>{
  for(const item of [...REWARDS,...SPECIAL_REWARDS]){
    const r=new Run(item.heroId || 'barbarian',seededRandom(42));
    r.applyReward(scroll);
    r.defeatedBosses=new Set(['boss-vice-city-duo','boss-vaitran','boss-todd']);
    if(!rewardEligible(item,r.heroId,r.items,81,r.consumables,r.defeatedBosses))continue;
    r.rng=()=>0;
    choose(r,item);
    const common=!item.unique&&REWARDS.includes(item)&&[undefined,'common'].includes(item.tier)&&!item.rarity;
    assert.equal(r.items.filter(x=>x===item.id).length,common?2:1,item.id);
  }
});
test('Reissue threshold and stat change',()=>{
  for (const chance of [0.24999,0.25]) {
    const r=new Run('barbarian');
    r.applyReward(scroll);
    const before=r.hero.attack;
    r.rng=()=>chance;
    choose(r,REWARD_BY_ID['argument-fork']);
    assert.equal(r.hero.attack-before,chance<0.25?4:2);
  }
});
