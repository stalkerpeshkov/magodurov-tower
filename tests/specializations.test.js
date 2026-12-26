import test from 'node:test'
import assert from 'node:assert/strict'
import {Run} from '../src/game.js'
import {pendingPath,choosePath,effectPower,pathSummary} from '../src/specializations.js'
import {onDamage} from '../src/builds.js'
test('one permanent choice between floors 20 and 21',()=>{
  const r=new Run('mage')
  assert.equal(choosePath(r,'fire'),false)
  r.cleared=20
  assert.equal(pendingPath(r),true)
  assert.equal(choosePath(r,'bogus'),false)
  assert.ok(choosePath(r,'thorns'))
  assert.equal(choosePath(r,'all'),false)
  r.items.push('spike-sweater')
  r.startFloor()
  const hp=r.enemy.hp
  onDamage(r,[],false,100)
  assert.equal(hp-r.enemy.hp,11)
  r.resetCombat()
  assert.match(pathSummary(r),/Мазохист/)
  assert.equal(pendingPath(new Run('mage')),false)
})
test('specialists boost one source, universal boosts all six',()=>{
  for(const kind of ['fire','poison','blood','thorns','blast','counter']){
    assert.equal(effectPower(undefined,kind,100),100)
    assert.equal(effectPower('all',kind,100),110)
    for(const path of ['fire','poison','blood','thorns'])
      assert.equal(effectPower(path,kind,100),kind===path?(kind==='blood'?135:140):100)
  }
})
