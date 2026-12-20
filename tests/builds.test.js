import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Run, rewardEligible } from '../src/game.js'
import { ALL_REWARDS, REWARD_BY_ID } from '../src/data.js'

function fight(ids,floor=1){
  const r=new Run('barbarian',()=>0.1)
  for(const id of ids)r.applyReward(REWARD_BY_ID[id])
  r.cleared=floor-1
  r.startFloor()
  if(r.isBoss)r.beginBossFight()
  r.hero.attack=20
  r.hero.defense=0
  r.hero.hp=100
  Object.assign(r.enemy,{hp:1000,maxHp:1000,attack:50,defense:0})
  r.nextHero=r.nextEnemy=100
  return r
}
test('All 15 build rewards have art, prerequisites and one copy',()=>{
 const items=ALL_REWARDS.filter(x=>x.build)
 assert.equal(items.length,15)
 for(const i of items){
  assert.equal(i.art,i.id)
  assert.ok(existsSync('public/art/'+i.art+'.png'))
  assert.equal(rewardEligible(i,'mage',[]),!i.requiresItem)
  assert.ok(rewardEligible(i,'mage',[i.requiresItem]))
  assert.ok(!rewardEligible(i,'mage',[i.requiresItem,i.id]))
 }
})
test('Blocked hits do not stack. Fourth cut causes bleed and fire, Wolf blocks healing',()=>{
 for(const floor of [1,60]){
  const r=fight(['rust-grater','surgeon','blood-type','hot-sauce'],floor)
  r.enemy.shield=20
  const events=[]
  for(let i=0;i<5;i++)r.strike(true,events)
  assert.equal(events.filter(x=>x.status==='blood').length,1)
  assert.equal(r.status.fire,1)
  assert.equal(r.hero.hp,floor===1?103:100)
 }
})
test('Four fire ticks, poison cap, reduced boss damage and reset',()=>{
 const r=fight(['kid-matches','bad-yogurt','fuel-can','culture'])
 for(let i=0;i<9;i++)r.strike(true,[])
 assert.equal(r.status.poison,8)
 assert.equal(r.status.fire,3)
 const hits=r.tick(5)
 assert.deepEqual(hits.filter(x=>x.status==='fire').map(x=>x.damage),[23,23,23,23])
 assert.equal(hits.filter(x=>x.status==='poison').length,5)
 r.resetCombat()
 assert.equal(r.status.next,Infinity)
 const boss=fight(['bad-yogurt'],60)
 boss.strike(true,[])
 assert.equal(boss.tick(1)[0].damage,2)
})
test('Poison can finish combat exactly once',()=>{
 const r=fight(['bad-yogurt'])
 r.enemy.hp=22
 r.strike(true,[])
 assert.equal(r.tick(10)[0].damage,2)
 assert.equal(r.cleared,1)
 assert.equal(r.state,'reward')
})
test('Reflection and retaliation do not trigger attack effects',()=>{
 const r=fight(['spike-sweater','wire','nervous-tic','bad-yogurt'])
 r.strike(false,[])
 assert.equal(r.enemy.hp,975)
 assert.equal(r.status.poison,0)
})
test('Execute excludes bosses and rare opponents',()=>{
 for(const kind of ['common','rare','boss']){
  const r=fight(['last-argument'])
  r.enemyRarity=kind
  r.enemy.hp=160
  r.strike(true,[])
  assert.equal(r.enemy.hp,kind==='common'?0:140)
 }
})
test('Fire and poison have independent clocks, burning target takes extra damage',()=>{
 const r=fight(['kid-matches','bad-yogurt','reverse-extinguisher'])
 r.rng=()=>.9
 r.strike(true,[])
 r.tick(.5)
 r.rng=()=>.01
 r.strike(true,[])
 assert.equal(r.tick(.5)[0].status,'poison')
 assert.equal(r.tick(.5)[0].status,'fire')
 const events=[]
 r.strike(true,events)
 assert.equal(events[0].damage,24)
})
test('Toxic chat reduces enemy damage after five doses',()=>{
 const r=fight(['bad-yogurt','toxic-cloud'])
 for(let i=0;i<5;i++)r.strike(true,[])
 r.strike(false,[])
 assert.equal(r.hero.hp,57)
})
test('Bandage improves flask recovery up to max hp',()=>{
 const r=fight(['odd-bandage'])
 r.hero.hp=1
 assert.equal(r.useConsumable('sturdy-flask'),Math.round(.75*1.1*r.combatHero.maxHp))
})
