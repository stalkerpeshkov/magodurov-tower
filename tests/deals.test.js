import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../src/game.js';
import {REWARD_BY_ID} from '../src/data.js';

function meeting(which, outcome=0) {
  const run=new Run('barbarian',()=>0);
  run.cleared=17;
  run.applyReward(REWARD_BY_ID.axe);
  const rolls=[.08,which];
  run.randomEvents.rng=()=>rolls.shift()??outcome;
  assert.ok(run.randomEvents.offer());
  assert.equal(run.randomEvents.accept(),false);
  return run;
}

test('forge success and failure settle exactly once',()=>{
  for(const roll of [0,.75]){
    const r=meeting(0,roll),m=r.randomEvents;
    assert.equal(m.current.id,'forge');
    assert.ok(m.choose(0));
    assert.equal(m.choose(0),false);
    assert.equal(m.skip(),false);
    assert.equal(r.hero.attack,roll===0?27:19);
    assert.ok(m.continue());
  }
});

test('market trades one copy, preserves subsequent modifiers and allows refusal',()=>{
  const r=meeting(.26),m=r.randomEvents;
  assert.equal(m.current.id,'market');
  assert.ok(m.choose(0));
  assert.deepEqual(r.items,[m.current.reward]);
  const other=meeting(.26);
  assert.ok(other.randomEvents.skip());
  other.applyReward(REWARD_BY_ID['coward-armor']);
  other.removeGear(REWARD_BY_ID.axe);
  assert.ok(Math.abs(other.hero.attack-19*.85)<1e-6);
});

test('altar excludes banned card on reroll and respects frozen reward',()=>{
  const r=meeting(.51),m=r.randomEvents;
  assert.equal(m.current.id,'altar');
  assert.ok(m.choose(0));
  m.continue();
  r.pendingFreeze={id:'boots',index:1};
  r.startFloor();
  r.completeFloor();
  assert.equal(r.offers[1].id,'boots');
  assert.ok(!r.offers.some(x=>r.banned.has(x.id)));
  assert.ok(r.rerollRewards());
  assert.ok(!r.offers.some(x=>r.banned.has(x.id)));
});

test('loan takes exactly three nonboss rewards and preserves frozen card',()=>{
  const r=meeting(.9),m=r.randomEvents;
  assert.equal(m.current.id,'loan');
  assert.ok(m.choose(0));
  assert.ok(r.items.includes(m.current.reward));
  m.continue();
  r.pendingFreeze={id:'boots',index:1};
  for(const debt of [2,1,1,0,0]){
    r.startFloor();
    r.completeFloor();
    assert.equal(r.loanDebt,debt);
    if(r.cleared===20){
      assert.equal(r.offers[1].id,'boots');
      assert.ok(r.offers.some(x=>x.rarity==='legendary'));
      r.chooseReward('boots');
    }else assert.equal(r.state,r.cleared===22?'reward':'ready');
  }
});
test('active set protects the final axe and altar cannot ban a carried card',()=>{
  const r=new Run('barbarian',()=>0);
  for(const id of ['axe','offensive-shield','rust-grater'])r.applyReward(REWARD_BY_ID[id]);
  assert.ok(r.activeSets.has('mince'));
  r.pendingFreeze={id:'axe',index:0};
  r.cleared=17;
  const rolls=[.08,0];
  r.randomEvents.rng=()=>rolls.shift()??0;
  assert.ok(r.randomEvents.offer());
  assert.equal(r.randomEvents.current.id,'altar');
  assert.ok(!r.randomEvents.current.choices.includes('axe'));
});
