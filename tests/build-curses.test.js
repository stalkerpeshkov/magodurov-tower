import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,rewardEligible} from '../src/game.js'
import {REWARD_BY_ID} from '../src/data.js'
import {buildCurses,onDamage,pulse} from '../src/builds.js'
import {contract} from '../src/sets.js'
import {stackDescription} from '../src/inventory.js'

for(const item of buildCurses) test(item.name+' needs a source and cannot stack',()=>{
  const can=(items,floor=21)=>rewardEligible(item,'mage',items,floor)
  assert.ok(!can([]))
  for(const source of item.requiresAny){
    assert.ok(!can([source],20))
    assert.ok(can([source]))
    assert.ok(!can([source,item.id]))
  }
  assert.ok(stackDescription(item,1,0,0,true).join(' ').includes(item.cost))
})

test('contract refunds only its own three penalties in either order',()=>{
  for(const first of [true,false]){
    const r=new Run('mage')
    const curses=buildCurses.map(i=>i.id)
    for(const id of first?[...contract.items,...curses]:[...curses,...contract.items])
      r.applyReward(REWARD_BY_ID[id])
    assert.ok(r.activeSets.has('contract'))
    assert.equal(r.healingMultiplier,.8)
    assert.equal(r.combatHero.damageMultiplier,.9)
    assert.equal(r.combatHero.damageTakenMultiplier,1.15)
  }
})

test('six effects receive only their own curse multiplier, including specialization',()=>{
  const r=new Run('barbarian',()=>.01)
  r.items.push(...buildCurses.map(i=>i.id),'kid-matches','bad-yogurt','rust-grater','spike-sweater','nervous-tic')
  r.path='fire'
  r.startFloor()
  r.hero.attack=100
  r.enemy.hp=r.enemy.maxHp=10000
  r.status.poison=1
  r.status.blood=4
  const events=[]
  onDamage(r,events,true,1)
  onDamage(r,events,false,100)
  r.time=r.status.next
  pulse(r,events)
  const hits=Object.fromEntries(events.filter(e=>e.status).map(e=>[e.status,e.damage]))
  assert.deepEqual(hits,{blood:140,blast:90,thorns:32,counter:131,fire:53,poison:168})
  r.status.fire=0
  const cold=[]
  onDamage(r,cold,false,100)
  assert.equal(cold.find(e=>e.status==='thorns').damage,14)
})
