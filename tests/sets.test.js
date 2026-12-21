import test from 'node:test'
import assert from 'node:assert/strict'
import {inventoryMarkup,inventoryDetails} from '../src/inventory.js'
import {Run} from '../src/game.js'
import {sets} from '../src/sets.js'
import {REWARD_BY_ID} from '../src/data.js'
import {createBook} from '../src/records.js'
import {setJournal,activeRecipes} from '../src/sets-ui.js'

const ids=name=>sets.find(s=>s.id===name).items
function fight(name,extra=[]){
  const r=new Run('barbarian',()=>.1)
  for(const id of [...ids(name),...extra])r.applyReward(REWARD_BY_ID[id])
  r.startFloor()
  r.hero.attack=20
  r.hero.defense=10
  r.hero.hp=50
  Object.assign(r.enemy,{maxHp:10000,hp:10000,defense:0,attack:60})
  r.nextEnemy=100
  r.nextHero=1
  return r
}

test('sets require distinct pieces and can be earned only once per run',()=>{
 for(const set of sets){
  let unlocks=0
  const r=new Run('barbarian',Math.random,t=>{if(t==='set_completed')unlocks++})
  const [a,b,c]=set.items
  for(const id of [b,b,c])r.applyReward(REWARD_BY_ID[id])
  assert.equal(r.activeSets.size,0)
  for(const id of [a,c])r.applyReward(REWARD_BY_ID[id])
  assert.equal(unlocks,1)
  assert.ok(r.activeSets.has(set.id))
 }
})
test('snack heals on victory only, respects max HP',()=>{
 for(const [skipped,hp] of [[true,50],[false,55]]){
  const r=fight('snack')
  r.completeFloor(skipped)
  assert.equal(r.hero.hp,hp)
 }
 const r=fight('snack')
 r.hero.hp=r.hero.maxHp-1
 r.completeFloor()
 assert.equal(r.hero.hp,r.hero.maxHp)
})
test('bleed scales with armor and thorns reflect actual damage',()=>{
 const r=fight('mince'),e=[]
 for(let i=0;i<5;i++)r.strike(true,e)
 assert.equal(e.at(-1).damage,25)
 const t=fight('hug')
 t.hero.hp=100
 t.strike(false,[])
 assert.equal(t.enemy.hp,9985)
})
test('grill adds fourth fire stack and lab increases poison damage',()=>{
 const r=fight('grill',ids('lab'))
 for(let i=0;i<5;i++)r.strike(true,[])
 assert.equal(r.status.fire,4)
 const ticks=r.tick(1).filter(x=>x.status)
 assert.equal(ticks.find(x=>x.status==='poison').damage,375)
 r.resetCombat()
 assert.equal(r.status.fire,0)
 assert.equal(r.activeSets.size,2)
})
test('coder and socks grant independent hits on tenth attack',()=>{
 for(const socks of [false,true]){
  const r=fight('coder',socks?Array(3).fill('hustle-socks'):[])
  r.hero.hp=100 // no low-HP passive
  r.enemy.heroAttackCycles=9
  const hits=r.tick(1).filter(x=>x.type==='hit')
  assert.deepEqual(hits.map(x=>x.damage),socks?[30,15,30,30]:[30,15,30])
 }
})
test('recipes persist without carrying bonuses, magic runs cannot reveal recipes',()=>{
 let data=null
 const storage=()=>({getItem:()=>data,setItem:(_,v)=>data=v})
 const icon=id=>id
 for(const magic of [true,false]){
  const book=createBook(storage)
  const r=new Run('mage',Math.random,book.track().observe)
  if(magic)r.magic={id:'test'}
  for(const id of ids('grill'))r.applyReward(REWARD_BY_ID[id])
  assert.equal(r.activeSets.size,1)
  const loaded=createBook(storage)
  assert.equal(loaded.known.has('grill'),!magic)
  const next=new Run('mage')
  assert.equal(next.activeSets.size,0)
  next.items=ids('grill').slice(0,2)
  assert.equal(activeRecipes(next,icon,loaded.known).includes('argument-fork'),!magic)
  assert.equal(setJournal(loaded.known,icon).includes('Шашлычная'),!magic)
 }
})
const curseAxe='hungry-axe', boots='debtor-boots', armor='coward-armor'
function give(r,...items){for(const id of items)r.applyReward(REWARD_BY_ID[id])}

test('contract keeps every bonus in all six orders without healing or clamping on the final boots',()=>{
  for(const a of ids('contract'))for(const b of ids('contract')){
    if(a===b)continue
    const c=ids('contract').find(x=>x!==a&&x!==b)
    const r=new Run('barbarian')
    give(r,a,b)
    assert.equal(r.activeSets.size,0)
    const hp=r.hero.hp
    give(r,c)
    assert.equal(r.hero.attack,33)
    assert.equal(r.hero.maxHp,160)
    assert.equal(r.hero.hp,hp)
    assert.equal(r.hero.speed,1.4)
    assert.equal(r.hero.defense,13)
    assert.equal(r.hero.damageTakenMultiplier,1)
    assert.match(inventoryMarkup(r.items,id=>id),/Штраф снят комплектом/)
  }
})

test('contract respects later bonuses, rounding and duplicate penalties before and after completion',()=>{
  const r=new Run('barbarian')
  give(r,boots,'heart',boots,armor,'axe',armor)
  r.hero.hp=42
  give(r,curseAxe)
  assert.equal(r.hero.hp,42)
  assert.equal(r.hero.maxHp,162)
  assert.ok(Math.abs(r.hero.attack-(23*.85+14))<1e-9)
  give(r,curseAxe,boots,armor)
  assert.equal(r.hero.damageTakenMultiplier,1.2)
  assert.equal(r.hero.maxHp,138)
  assert.ok(Math.abs(r.hero.attack-((23*.85+28)*.85))<1e-9)
  assert.match(inventoryDetails(r.items,boots,id=>id),/Первая копия без штрафа/)
})

test('gear exchanged before or after contract does not leave phantom attack',()=>{
  for(const early of [true,false]){
    const r=new Run('barbarian')
    give(r,'axe',armor,armor)
    if(early)r.removeGear(REWARD_BY_ID.axe)
    give(r,boots,curseAxe)
    if(!early)r.removeGear(REWARD_BY_ID.axe)
    assert.ok(Math.abs(r.hero.attack-(19*.85+14))<1e-9)
  }
})
