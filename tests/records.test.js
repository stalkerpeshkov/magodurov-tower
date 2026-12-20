import test from 'node:test'
import assert from 'node:assert/strict'
import {createBook} from '../src/records.js'
import {Run} from '../src/game.js'

test('records survive reload and separate magic, milestones persist',()=>{
  let value=null
  const storage=()=>({getItem:()=>value,setItem:(_,v)=>{value=v}})
  const book=createBook(storage)
  const s=book.track()
  const r=new Run('mage',Math.random,s.observe)
  r.cleared=50
  r.emit('floor_cleared')
  assert.equal(s.newAwards.length,2)
  r.secondChanceUsed=true
  r.emit('healing',{amount:20,source:'flask'})
  r.emit('defeat')
  assert.equal(s.flasks,1)
  assert.equal(s.healed,20)
  const other=createBook(storage).track()
  r.observer=other.observe
  r.magic={id:'test'}
  r.cleared=650
  r.floor=650
  r.emit('floor_cleared')
  assert.deepEqual(other.newAwards,[])
  assert.equal(JSON.parse(value).plain.mage,50)
  assert.equal(JSON.parse(value).magic.mage,650)
  assert.match(createBook(storage).panel(),/★ Я сам/)
})
test('skips, death and actual damage are tracked without storage',()=>{
  const b=createBook(()=>{throw Error()})
  const s=b.track()
  const r=new Run('barbarian',Math.random,s.observe)
  r.startFloor()
  r.emit('hit',{from:'hero',damage:13})
  r.emit('hit',{from:'enemy',damage:8})
  r.emit('defeat')
  assert.deepEqual(s.newAwards,['Первый блин'])
  assert.equal(s.dealt,13)
  assert.equal(s.taken,8)
  r.isBoss=true
  r.emit('floor_cleared',{skipped:true})
  assert.equal(s.bosses,0)
  assert.equal(s.skips,1)
  assert.match(b.note(),/недоступно/)
})

test('Build achievements persist once, only in regular runs',()=>{
  let value;
  const book=createBook(()=>({getItem:()=>value,setItem:(_,v)=>{value=v}}));
  for(const mode of ['magic','trial','plain','plain']){
    const expected=mode==='plain'&&!value?4:0;
    const s=book.track();
    const r=new Run('mage',Math.random,s.observe);
    if(mode==='magic')r.magic={};
    if(mode==='trial')r.trial={id:'fire'};
    r.activeSets.add('hug');
    r.items=['armor','armor','armor'];
    r.emit('hit',{damage:1,from:'hero',status:'blast'});
    r.emit('hit',{damage:1,from:'hero',status:'thorns',synergies:['roast']});
    r.emit('floor_cleared',{});
    assert.equal(s.newAwards.length,expected);
  }
  assert.equal(JSON.parse(value).awards.length,4);
});
