import test from 'node:test'
import assert from 'node:assert/strict'
import {Run} from '../src/game.js'
import {offerRoutes,chooseRoute} from '../src/routes.js'

function setup(floor,roll){
  const r=new Run('barbarian',()=>roll)
  r.cleared=floor
  r.items.push('axe')
  return r
}
test('routes open once per midpoint and never on debt or bosses',()=>{
  const r=setup(4,0)
  assert.ok(!offerRoutes(r))
  r.cleared=5
  r.loanDebt=1
  assert.ok(!offerRoutes(r))
  r.loanDebt=0
  r.hero.hp=1
  assert.ok(offerRoutes(r))
  assert.equal(r.routes.length,3)
  assert.ok(!chooseRoute(r,'cache'))
  assert.ok(chooseRoute(r,'rest'))
  assert.equal(r.hero.hp,1+Math.round(r.combatHero.maxHp*.2))
  assert.ok(!chooseRoute(r,'rest'))
  assert.ok(!offerRoutes(r))
  r.cleared=10
  assert.ok(!offerRoutes(r))
})
for(const [roll,stat] of [[.1,'maxHp'],[.45,'speed'],[.85,'attack']]){
 test('elite '+stat+' survives second chance, reward survives reroll',()=>{
  const r=setup(15,roll), normal=setup(15,roll)
  normal.startFloor()
  offerRoutes(r)
  assert.ok(chooseRoute(r,'elite'))
  r.startFloor()
  assert.ok(r.enemy[stat]>normal.enemy[stat])
  const boosted=r.enemy[stat]
  r.state='second-chance'
  assert.ok(r.revive())
  assert.equal(r.enemy[stat],boosted)
  r.enemy.hp=0
  r.completeFloor()
  const quality=roll<.25?'legendary':'rare'
  const check=()=>{
    assert.equal(new Set(r.offers.map(i=>i.id)).size,3)
    assert.ok(r.offers.some(i=>(i.rarity??i.tier)===quality))
  }
  check()
  assert.ok(r.rerollRewards())
  check()
  r.chooseReward(r.offers.find(i=>!i.skipFloor).id)
  r.startFloor()
  assert.equal(r.elite,null)
  assert.equal(r.routeReward,null)
 })
}
test('guaranteed cursed card keeps a carried reward in place',()=>{
 const r=setup(5,.4)
 offerRoutes(r)
 chooseRoute(r,'curse')
 r.pendingFreeze={index:2,id:'axe',carried:true}
 r.startFloor()
 r.enemy.hp=0
 r.completeFloor()
 assert.ok(r.offers.some(i=>i.rarity==='cursed'))
 assert.equal(r.offers[2].id,'axe')
})
for(const [roll,id] of [[.45,'market'],[.9,'mystery']]){
 test(id+' uses existing encounters without repeated fork',()=>{
  const r=setup(15,roll)
  offerRoutes(r)
  assert.ok(chooseRoute(r,id))
  assert.equal(r.state,'random-event')
  assert.ok(r.randomEvents.skip())
  assert.ok(!offerRoutes(r))
  assert.ok(!r.randomEvents.offer())
  r.startFloor()
  assert.equal(r.floor,16)
 })
}
