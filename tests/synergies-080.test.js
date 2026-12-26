import test from 'node:test'
import assert from 'node:assert/strict'
import {Run} from '../src/game.js'
import {REWARD_BY_ID} from '../src/data.js'
import {onDamage,pulse} from '../src/builds.js'
import {stitches,ferment,reflex,synergyHint,synergyPanel} from '../src/synergies.js'
import {setJournal,activeRecipes} from '../src/sets-ui.js'
import {createBook} from '../src/records.js'

function battle(items,observer){
  const r=new Run('mage',()=>.01,observer)
  for(const id of items)r.applyReward(REWARD_BY_ID[id])
  r.cleared=25
  r.startFloor()
  r.hero.attack=100
  r.hero.defense=20
  r.enemy.hp=r.enemy.maxHp=10000
  return r
}
for(const rule of [stitches,ferment,reflex])test(rule.name+' appears in hints and inventory only with both pieces',()=>{
  const [a,b]=rule.items
  assert.ok(!synergyPanel([a,a]).includes(rule.name))
  assert.ok(synergyHint(a,[b]).includes(rule.name))
  assert.ok(synergyHint(b,[a]).includes(rule.name))
  assert.ok(synergyPanel([a,b]).includes(rule.description))
})
test('stitches tests remaining HP before the bleeding hit',()=>{
  const r=battle(['rust-grater','surgeon','odd-bandage'])
  r.enemy.hp=5000
  const blood=()=>{
    r.status.blood=3
    const log=[]
    onDamage(r,log,true,10)
    return log[0].damage
  }
  assert.equal(blood(),100)
  assert.equal(blood(),135)
})
test('fermentation keeps initial poison gate and reduces blast interval',()=>{
  const r=battle(['kid-matches','bad-yogurt','fuel-can','culture'])
  const explode=t=>{
    r.time=t
    const log=[]
    onDamage(r,log,true,10)
    return log.some(e=>e.status==='blast')
  }
  assert.deepEqual([0,.1,1.59,1.6].map(explode),[false,true,false,true])
})
test('steel reflex stacks with venom, respects chance and unlocks return award',()=>{
  const book=createBook(()=>({getItem:()=>null,setItem:()=>{}}))
  const track=book.track()
  const r=battle(['spike-sweater','wire','nervous-tic','bad-yogurt'],track.observe)
  const counter=()=>{
    const log=[]
    onDamage(r,log,false,10)
    return log.find(e=>e.status==='counter')
  }
  assert.equal(counter().damage,85)
  r.emit('floor_cleared',{})
  assert.ok(book.panel().includes('Сдачи не надо'))
  assert.equal(track.newAwards.length,1)
  r.status.poison=3
  assert.equal(counter().damage,110)
  r.rng=()=>.2
  assert.equal(counter(),undefined)
})
const trio=['hell-stove','toxic-fang','spite-glove']
test('debut recipe stays secret until discovery',()=>{
  assert.ok(!setJournal(new Set(),id=>id).includes('Адский дебют'))
  const r=battle(trio.slice(0,2))
  assert.ok(!activeRecipes(r,id=>id).includes('Адский дебют'))
  assert.ok(activeRecipes(r,id=>id,new Set(['debut'])).includes('2/3 · Адский дебют'))
  r.applyReward(REWARD_BY_ID[trio[2]])
  assert.ok(activeRecipes(r,id=>id).includes('★ Адский дебют'))
})
test('debut doubles each actual source once per fight and resets on revive',()=>{
  const r=battle(['kid-matches','bad-yogurt','rust-grater','spike-sweater','nervous-tic',...trio])
  function cycle(t){
    const log=[]
    r.time=t
    Object.assign(r.status,{blood:4,poison:1,fire:0,fireAt:Infinity,poisonAt:Infinity})
    onDamage(r,log,true,10)
    onDamage(r,log,false,100)
    r.time=r.status.next
    pulse(r,log)
    return Object.fromEntries(log.map(e=>[e.status,e.damage]))
  }
  const first=cycle(0),again=cycle(3)
  assert.deepEqual(Object.keys(first).sort(),['blast','blood','counter','fire','poison','thorns'])
  for(const key of Object.keys(first))assert.equal(first[key],2*again[key],key)
  r.state='second-chance'
  assert.ok(r.revive())
  assert.equal(r.status.spent.size,0)
  r.enemy.hp=r.enemy.maxHp=10000
  assert.deepEqual(cycle(0),first)
})
