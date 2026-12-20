import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Run} from '../src/game.js'
import {REWARD_BY_ID} from '../src/data.js'
import {evolutionLabel,evolvedItems} from '../src/evolutions.js'
import {inventoryMarkup} from '../src/inventory.js'

function training(id,count=3){
  const r=new Run('barbarian',()=>.6)
  r.items=Array(count).fill(id)
  r.startFloor()
  Object.assign(r.hero,{attack:40,defense:0,speed:1})
  Object.assign(r.enemy,{attack:50,defense:10,hp:10000,maxHp:10000})
  r.nextEnemy=100
  r.nextHero=1
  return r
}
function strike(r,hero=true){
  const events=[]
  r.strike(hero,events)
  return events[0]
}
test('Axe pierces once at three copies and never stacks again',()=>{
  assert.deepEqual([2,3,6].map(n=>strike(training('axe',n)).damage),[30,31,31])
})
test('First direct hit is reduced once, refreshed on reset and works with stone',()=>{
  const r=training('armor')
  r.battleLink='stone'
  assert.equal(strike(r,false).damage,30)
  assert.equal(strike(r,false).damage,50)
  r.resetCombat()
  assert.ok(r.armorReady)
})
test('Boots and fork roll below 5%, no additional critical multiplier',()=>{
  for(const [id,hero,key] of [['boots',false,'dodged'],['argument-fork',true,'critical']]){
    const r=training(id)
    r.rng=()=>.05
    assert.equal(strike(r,hero)[key],false)
    r.rng=()=>.049
    assert.equal(strike(r,hero).damage,hero?60:0)
  }
  const r=training('argument-fork')
  r.hero.criticalEvery=1
  r.hero.criticalMultiplier=3
  r.rng=()=>0
  assert.equal(strike(r).damage,90)
})
test('Socks add one full hit every ten attack cycles without boosting multicast',()=>{
  const r=training('hustle-socks')
  r.hero.hitsPerAttack=2
  r.hero.secondHitScale=.5
  assert.equal(r.tick(9).length,18)
  assert.deepEqual(r.tick(1).map(x=>x.damage),[30,15,30])
  assert.equal(r.enemy.heroAttackCycles,10)
})
test('Reissue can supply third copy and inventory shows evolution',()=>{
  const r=training('axe',1)
  r.items.push('reissue-scroll')
  r.state='reward'
  r.offers=[REWARD_BY_ID.axe]
  r.rng=()=>0
  assert.ok(r.chooseReward('axe'))
  assert.ok(evolvedItems(r.items).has('axe'))
  assert.match(inventoryMarkup(r.items,()=>''),/★ Топор, который смог/)
  assert.match(evolutionLabel(REWARD_BY_ID.axe,['axe','axe']),/3\/3/)
})