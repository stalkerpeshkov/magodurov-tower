import {tradeNotes} from '../src/random-events/deal-ui.js';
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

test('trade preview warns only when losing the third copy or an active link',()=>{
  const run=new Run('barbarian');
  const market={id:'market',reward:'sturdy-flask'};
  for(const id of ['axe','axe','armor','potion'])run.applyReward(REWARD_BY_ID[id]);
  assert.match(tradeNotes(run,{id:'forge'},'axe')[0],/Успех/);
  assert.deepEqual(tradeNotes(run,market,'axe'),[]);
  run.applyReward(REWARD_BY_ID.axe);
  assert.match(tradeNotes(run,market,'axe')[0],/потеря эволюции/);
  run.applyReward(REWARD_BY_ID.axe);
  assert.deepEqual(tradeNotes(run,market,'axe'),[]);
  assert.match(tradeNotes(run,market,'armor')[0],/Живой щит/);
  run.applyReward(REWARD_BY_ID.armor);
  assert.deepEqual(tradeNotes(run,market,'armor'),[]);
});

test('altar protects recipe secrecy until discovery',()=>{
  const run=new Run('barbarian');
  for(const id of ['kid-matches','fuel-can'])run.applyReward(REWARD_BY_ID[id]);
  const altar={id:'altar'};
  assert.deepEqual(tradeNotes(run,altar,'argument-fork'),[]);
  assert.match(tradeNotes(run,altar,'argument-fork',new Set(['grill']))[0],/комплекта/);
});
import {offerDeal} from '../src/random-events/deals.js'
import {dealScreen} from '../src/random-events/deal-ui.js'

function lateDeal(id,prepare=()=>{}){
  const run=new Run('mage',()=>0)
  run.cleared=24
  prepare(run)
  const event=offerDeal(run,run.rng,null,id)
  if(event)run.randomEvents.open(event)
  return run
}
test('donation cannot kill, repeat or bypass frozen or banned cards',()=>{
  const run=lateDeal('donor',r=>{
    r.banned.add('rust-grater')
    r.pendingFreeze={id:'bad-yogurt',index:0}
  })
  const m=run.randomEvents
  const hp=run.hero.hp
  assert.equal(m.current.choices.length,3)
  assert.ok(!m.current.choices.some(id=>['rust-grater','bad-yogurt'].includes(id)))
  assert.match(dealScreen(m.current,id=>id,run),/Останется/)
  assert.ok(m.choose(0))
  assert.ok(!m.choose(0))
  assert.equal(run.hero.hp,hp-Math.ceil(hp*.2))
  assert.ok(run.items.includes(m.current.choices[0]))
  assert.equal(lateDeal('donor',r=>r.hero.hp=Math.ceil(r.hero.maxHp*.2)).state,'ready')
})
test('pharmacy only trades a real flask for eligible upgrades',()=>{
  const prepare=r=>r.applyReward(REWARD_BY_ID['kid-matches'])
  assert.equal(lateDeal('pharmacy').state,'ready')
  assert.equal(lateDeal('pharmacy',r=>{prepare(r);r.consumables['sturdy-flask']=0}).state,'ready')
  const run=lateDeal('pharmacy',prepare)
  assert.deepEqual(run.randomEvents.current.choices,['fuel-can'])
  assert.ok(run.randomEvents.choose(0))
  assert.ok(run.items.includes('fuel-can'))
  assert.equal(run.consumables['sturdy-flask'],0)
  assert.equal(lateDeal('pharmacy',r=>{prepare(r);r.applyReward(REWARD_BY_ID['fuel-can'])}).state,'ready')
})
test('copier previews evolution, declining is free and copying costs a freeze',()=>{
  const prepare=r=>{r.applyReward(REWARD_BY_ID.axe);r.applyReward(REWARD_BY_ID.axe)}
  const run=lateDeal('copier',prepare)
  assert.match(dealScreen(run.randomEvents.current,id=>id,run),/Топор, который смог/)
  assert.ok(run.randomEvents.choose(0))
  assert.equal(run.freezesRemaining,0)
  assert.equal(run.items.length,3)
  assert.ok(run.randomEvents.continue())
  assert.equal(offerDeal(run,run.rng,null,'copier'),null)
  const skip=lateDeal('copier',prepare)
  assert.ok(skip.randomEvents.skip())
  assert.equal(skip.freezesRemaining,1)
  assert.equal(skip.items.length,2)
})
