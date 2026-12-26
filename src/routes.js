import {offerDeal} from './random-events/deals.js'
import {SLOT,SLOGANS} from './random-events/config.js'

const modifiers = [
  {name:'Живучий', stat:'maxHp', factor:1.35, text:'+35% здоровья'},
  {name:'Бешеный', stat:'speed', factor:1.25, text:'+25% скорости атаки'},
  {name:'Лютый', stat:'attack', factor:1.2, text:'+20% атаки'}
]
const pick=(pool,rng)=>pool[Math.floor(rng()*pool.length)]

export function offerRoutes(run){
  const floor=run.cleared
  if(run.state!=='ready' || floor%10!==5 || run.routeFloor===floor ||
    run.loanDebt || run.effects.has('magic_debt') || run.effects.has('fortune_smile')) return false
  const mod=pick(modifiers,run.rng)
  const max=run.combatHero.maxHp
  const heal=Math.min(max-run.hero.hp,Math.round(max*.2*run.healingMultiplier))
  const rest=heal>0 ? {id:'rest',title:'Комната отдыха',icon:'potion',text:'Восстановить '+heal+' HP перед боем.',heal}
    : {id:'cache',title:'Заначка',icon:'heart',text:'Получить +5 к максимуму HP и 5 HP.'}
  const elite={id:'elite',title:'Кровавая лестница',icon:'hungry-axe',mod,
    text:'Следующий враг получает '+mod.text+'. За победу — карта редкого предмета с шансом 25% на легендарный.'}
  const choices=[{id:'curse',title:'Проклятые катакомбы',icon:'coward-armor',text:'После ближайшего боя одна из трёх карт будет проклятой.'}]
  const events=run.randomEvents
  const gap=floor-events.lastAppeared
  if(floor>=SLOT.minFloor && gap>=(events.current?.choices?7:SLOT.interval)){
    const market=offerDeal(run,run.rng,null,'market')
    if(market) choices.push({id:'market',title:'Подозрительный переулок',icon:'boots',text:'Зайти на Барахолку. Можно обменять вещь на редкую.',event:market})
    choices.push({id:'mystery',title:'Дверь без таблички',icon:'safety-textbook',text:'Случайная встреча. Можно уйти без сделки.'})
  }
  run.routeFloor=floor
  run.routes=[rest,elite,pick(choices,run.rng)]
  return true
}

export function chooseRoute(run,id){
  const choice=run.routes?.find(c=>c.id===id)
  if(!choice || run.state!=='ready' || run.routeFloor!==run.cleared)return false
  run.routes=null
  if(id==='rest'){
    run.hero.hp+=choice.heal
    if(run.hero.hp===run.combatHero.maxHp && !run.hero.overhealToMaxHp)run.healingCarry=0
    run.emit('healing',{amount:choice.heal,source:'reward'})
  }else if(id==='cache'){
    run.hero.maxHp+=5
    run.hero.hp=Math.min(run.combatHero.maxHp,run.hero.hp+5)
  }else if(id==='mystery'||id==='market'){
    const event=choice.event || (run.rng()<.5 && offerDeal(run,run.rng,run.randomEvents.current?.id)) ||
      {id:SLOT.id,sloganId:pick(SLOGANS,run.randomEvents.cosmeticRng).id}
    run.randomEvents.open(event)
  }else run.nextRoute=choice
  run.randomEvents.checked.add(run.cleared)
  return true
}

export function enterRoute(run){
  const route=run.nextRoute
  run.nextRoute=null
  run.elite=null
  run.routeReward=null
  if(!route || run.isBoss)return
  if(route.id==='curse'){run.routeReward='cursed';return}
  const mod=route.mod
  run.elite=mod
  const boosted=run.enemy[mod.stat]*mod.factor
  run.enemy[mod.stat]=mod.stat==='speed'?boosted:Math.round(boosted)
  run.enemy.hp=run.enemy.maxHp
  run.enemySkillName=[mod.name,run.enemySkillName].filter(Boolean).join(' · ')
  run.enemyMechanic=mod.text+'. '+run.enemyMechanic
}

export function routeMenu(run,icon){
  return `<section class="archive trials paths routes">
    <small>ЭТАЖ ${run.cleared} ПРОЙДЕН · ♥ ${run.hero.hp} / ${run.combatHero.maxHp}</small>
    <h2>Куда теперь?</h2><div>Все дороги ведут на ${run.cleared+1}-й этаж.<br>Но есть нюанс.</div>
    ${run.routes.map(c=>`<button class="trial-card path-card" data-action="route" data-route="${c.id}">${icon(c.icon)}<span><strong>${c.title}</strong><br>${c.text}</span></button>`).join('')}
  </section>`
}
