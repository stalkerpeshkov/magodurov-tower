import {Run,seededRandom} from '../src/game.js'
import {offerRoutes,chooseRoute} from '../src/routes.js'
import {choosePath,pendingPath} from '../src/specializations.js'
import {HEROES} from '../src/data.js'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const n=+(process.argv[2]||500), cap=+(process.argv[3]||150)
const profiles={
  mixed:['laser-designator','strange-device','counts-gift','offensive-shield','bowel-curse','folya-blessing','archmage-boots','titan-axe','pretenders-relic','safety-textbook','favorite-toy','vidocq-mask','paladin-shield','elven-bread','second-heart','boots','axe','armor','heart','confidence-pot','argument-fork','hustle-socks'],
  effects:['bad-yogurt','rust-grater','kid-matches','hot-sauce','surgeon','fuel-can','culture','blood-type','toxic-cloud','reverse-extinguisher','spike-sweater','wire','nervous-tic','odd-bandage','last-argument']
};
function pick(r,policy,random){
  const hp=r.hero.hp/r.hero.maxHp;
  const priority=[...(hp<.45?['elven-bread','second-heart','feast','potion','suspicious-broth']:[]),
    ...(!r.consumables['sturdy-flask']?['sturdy-flask']:[]),
    ...(policy==='effects'?profiles.effects:[]),...profiles.mixed];
  if(policy!=='random'){
    for(const id of priority)if(r.offers.some(o=>o.id===id))return id;
  }
  return r.offers[Math.floor(random()*r.offers.length)].id;
}

const cursed=['hell-stove','toxic-fang','spite-glove']
const best=['counts-gift','laser-designator','offensive-shield','strange-device','folya-blessing','elven-bread','second-heart','archmage-boots','titan-axe','bowel-curse']
function play(hero,seed,policy){
 const disable=policy==='off';if(disable)policy='curse'
 const r=new Run(hero,seededRandom(seed)),random=seededRandom(seed+123456)
 let elites=0,won=0,debut=0,meetings=0,steps=0
 while(r.cleared<cap && r.state!=='defeat'){
  assert.ok(++steps<2000)
  if(r.state==='ready'){
   if(pendingPath(r))assert.ok(choosePath(r,['fire','blood','poison','thorns'].includes(policy)?policy:'all'))
   if(offerRoutes(r)){
    const route=policy==='rush'?'elite':policy==='safe'?r.routes[0].id:
      policy==='curse'&&r.routes[2].id==='curse'?'curse':
      r.hero.hp/r.combatHero.maxHp<.65?r.routes[0].id:'elite'
    assert.ok(chooseRoute(r,route))
   }
   if(r.state==='ready')r.randomEvents.offer()
   if(r.state==='ready'){r.startFloor();if(r.elite)elites++}
  }
  if(r.state==='random-event'){
   const m=r.randomEvents,e=m.current
   if(['donor','pharmacy','copier'].includes(e.id) &&
      (e.id!=='donor'||r.hero.hp>.75*r.combatHero.maxHp) &&
      (e.id!=='pharmacy'||r.consumables['sturdy-flask']>1)){
     assert.ok(m.choose(0));assert.ok(m.continue());meetings++
   }else assert.ok(m.skip())
   continue
  }
  if(r.state==='second-chance')assert.ok(r.revive())
  if(r.state==='boss-intro')r.beginBossFight()
  if(disable&&debut)r.activeSets.delete('debut')
  if(r.state==='battle'){
   while(r.state==='battle'){
    assert.ok(r.time<600)
    if(r.hero.hp<=r.combatHero.maxHp*.32)r.useConsumable('sturdy-flask')
    r.tick(.25)
   }
   if(r.elite&&r.cleared===r.floor)won++
   continue
  }
  assert.equal(r.state,'reward')
  const has=id=>r.offers.some(i=>i.id===id)
  const hp=r.hero.hp/r.combatHero.maxHp
  if(r.availableRerolls&&(r.cleared%10===0||hp<.35)&&!best.some(has)&&
    !(hp<.45&&['potion','feast','suspicious-broth'].some(has))&&
    !(policy==='curse'&&cursed.some(has)))r.rerollRewards()
  const id=(policy==='curse'&&cursed.find(has))||pick(r,!['mixed','safe','rush'].includes(policy)?'effects':'mixed',random)
  assert.ok(r.chooseReward(id))
  if(!debut&&r.activeSets.has('debut'))debut=r.cleared
 }
 return [r.cleared,r.state==='defeat'?r.enemyId:null,elites,won,debut,meetings,r.items.includes('strange-device')]
}
if(isMainThread){
 const rows=await Promise.all(Object.keys(HEROES).map(hero=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{workerData:hero,argv:[String(n),String(cap)]})
  w.on('message',resolve).on('error',reject)
 })))
 const results=Object.assign({},...rows)
 const lines=['hero,policy,runs,median,clear10,clear20,clear30,clear50,clear100,clear150,clear300,clear650,debut']
 for(const [key,a] of Object.entries(results)){
  const floors=a.map(r=>r[0]).sort((a,b)=>a-b)
  const median=(floors[Math.floor(n/2)]+floors[Math.floor((n-1)/2)])/2
  lines.push([...key.split('-'),n,median,...[10,20,30,50,100,150,300,650].map(f=>f>cap?'':floors.filter(v=>v>=f).length),a.filter(r=>r[4]).length].join(','))
 }
 writeFileSync('balance-080.csv',lines.join('\n')+'\n')

}else{
 const data={}
 for(const policy of ['mixed','safe','rush','effects','curse','blood','fire','poison','thorns','off']){
  const key=workerData+'-'+policy
  const rows=data[key]=Array.from({length:n},(_,i)=>play(workerData,i+1,policy))
  console.log(key,...[10,20,50,100,150].map(f=>rows.filter(a=>a[0]>=f).length),rows.filter(a=>a[4]).length)
 }
 parentPort.postMessage(data)
}
