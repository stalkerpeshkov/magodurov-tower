import {effectPower} from './specializations.js'
import {synergies,stitches,ferment,reflex,blast,roast,venom,dressing,slowEnemy,expireSlow} from './synergies.js';
// One copy per run. Upgrades enter the pool only after their source.
const common = [
  ['rust-grater','Ржавая тёрка','Каждое 5-е попадание вызывает кровотечение на 100% атаки','Натри врага по вкусу.'],
  ['kid-matches','Спички детям','20% на поджог за попадание. 25% атаки в секунду на 4 с, до 3 огней','Взрослых поблизости нет.'],
  ['bad-yogurt','Просроченный йогурт','Яд за попадание: 0,6% макс. HP в секунду, боссам 0,2%. До 5 доз','Живых бактерий всё больше.'],
  ['spike-sweater','Колючий свитер','Отражает 8% урона от прямых ударов','Бабушка вязала из арматуры.'],
  ['odd-bandage','Сомнительный бинт','+10% к эффективности лечения','Почти чистой стороной внутрь.']
]
const rare = [
  ['surgeon','Диплом хирурга','Кровотечение каждые 4 попадания вместо 5','Зачёт автоматом.','rust-grater'],
  ['fuel-can','Канистра веселья','+50% к урону горения','У праздника есть октановое число.','kid-matches'],
  ['culture','Закваска','Максимум 8 доз яда вместо 5','Теперь он разговаривает.','bad-yogurt'],
  ['nervous-tic','Нервный тик','20% после прямого урона ответить на 75% атаки','Рефлекс условно законный.'],
  ['wire','Колючая подкладка','Свитер отражает 20% урона вместо 8%','Теперь обнимемся.','spike-sweater'],
  ['hot-sauce','Острый соус','Кровотечение гарантированно поджигает цель','Остро будет дважды.','rust-grater']
]
const legendary = [
  ['blood-type','Группа крови','Кровотечение лечит на 15% нанесённого им урона','На рукаве и на полу.','rust-grater'],
  ['reverse-extinguisher','Огнетушитель наоборот','Горящая цель получает на 20% больше прямого урона от героя','Пломбу сорвать. Отойти.','kid-matches'],
  ['toxic-cloud','Токсичный чат','При 5 дозах яда враг бьёт на 15% слабее','Админ вышел.','bad-yogurt'],
  ['last-argument','Последний аргумент','Прямой удар добивает обычного врага с остатком менее 15% HP','Дискуссия закрыта.']
]
function make([id,name,effect,joke,requiresItem],quality){
  const rarity=quality==='legendary'?{rarity:quality,weight:.5}:
    quality==='rare'?{tier:quality,weight:requiresItem? .45:.17}:{weight:.58}
  const defense=['spike-sweater','odd-bandage','bad-yogurt','wire','culture'].includes(id)
  const effects=quality==='legendary'?[]:[{stat:defense?'defense':'attack',add:1}]
  const prefix=effects.length?(defense?'+1 защиты. ':'+1 атаки. '):''
  return {id,art:id,name,abilityText:effect,effect:prefix+effect,joke,requiresItem,...rarity,build:true,unique:true,maxCopies:1,
    minFloor:quality==='common'?4:6,effects}
}
export const builds=[...common.map(x=>make(x,'common')),...rare.map(x=>make(x,'rare'))]
export const finishers=legendary.map(x=>make(x,'legendary'))

export const buildCurses = [
  {id:'hell-stove', name:'Адская буржуйка', requiresAny:['kid-matches','hot-sauce'],
    boosts:['fire','blast'], factor:1.5, effect:'+50% урона поджога и взрывов',
    cost:'−20% эффективности лечения', joke:'Топится исключительно больничными.'},
  {id:'toxic-fang', name:'Зуб на всех', requiresAny:['bad-yogurt','rust-grater'],
    boosts:['poison','blood'], factor:1.4, effect:'+40% урона яда и кровотечения',
    cost:'−10% урона прямых ударов', joke:'Стоматолог просил выплюнуть.'},
  {id:'spite-glove', name:'Кулак взаимности', requiresAny:['spike-sweater','nervous-tic'],
    boosts:['thorns','counter'], factor:1.75, effect:'+75% урона шипов и контратак',
    cost:'+15% получаемого урона', joke:'Обиды принимаются без очереди.'}
].map(item=>({...item,art:item.id,rarity:'cursed',unique:true,maxCopies:1,minFloor:21,effects:[]}));

export function newEffects(items){
  return {owned:new Set(items),rules:new Set(synergies(items)),spent:new Set(),blood:0,fire:0,expires:0,poison:0,blastReady:0,rate:1,slowUntil:Infinity,fireAt:Infinity,poisonAt:Infinity, get next(){return Math.min(this.fireAt,this.poisonAt,this.slowUntil)}}
}

// Secondary damage never rolls another hit, leech, dodge or retaliation.
function extra(r,events,kind,power,poisoned=false,synergies=[]){
  const curse=buildCurses.find(item=>r.status.owned.has(item.id) && item.boosts.includes(kind))
  const debut=r.activeSets.has('debut') && !r.status.spent.has(kind)
  const base=Math.round(effectPower(r.path,kind,power)*(curse?.factor??1))
  const damage=Math.min(r.enemy.hp,base*(debut?2:1))
  if(damage<=0)return 0
  if(debut)r.status.spent.add(kind)
  r.enemy.hp-=damage
  const hit={type:'hit',from:'hero',damage,absorbed:0,comboIndex:0,reflected:true,status:kind}
  if(kind==='blood' && poisoned && r.enemy.hp>0){
    slowEnemy(r)
    hit.slowed=true
  }
  if(synergies.length)hit.synergies=synergies
  if(kind==='counter' && r.status.rules.has(reflex) && r.combatHero.defense>0)hit.steelReflex=true
  events.push(hit)
  r.emit('hit',hit)
  r.recoverEnemy(events)
  return damage
}
function ignite(r){
  const s=r.status
  s.fire=Math.min(r.activeSets.has('grill')?4:3,s.fire+1)
  s.expires=r.time+4
  if(s.fireAt===Infinity)s.fireAt=r.time+1
}
export function onDamage(r,events,hero,received){
  const s=r.status
  const has=id=>s.owned.has(id)
  if(!hero){
    if(has('spike-sweater')){
      let rate=r.activeSets.has('hug') ? .30 : has('wire') ? .20 : .08
      const triggers=[]
      if(s.fire && r.time<=s.expires){rate+=roast.bonus;triggers.push('roast')}
      if(has('odd-bandage') && r.hero.hp<r.combatHero.maxHp*dressing.threshold){
        rate+=dressing.bonus
        triggers.push('dressing')
      }
      extra(r,events,'thorns',received*rate,false,triggers)
    }
    if(r.enemy.hp && has('nervous-tic') && r.rng()<.2){
      const empowered=s.poison>=venom.doses
      const bonus=s.rules.has(reflex)?r.combatHero.defense*reflex.rate:0
      extra(r,events,'counter',r.combatHero.attack*(empowered?venom.power:.75)+bonus,false,empowered?['venom']:[])
    }
    return
  }
  const poisoned=s.poison>0
  let ignited=false
  if(has('bad-yogurt')){
    s.poison=Math.min(has('culture')?8:5,s.poison+1)
    if(s.poisonAt===Infinity)s.poisonAt=r.time+1
  }
  if(has('kid-matches') && r.rng()<.2){ignite(r);ignited=true}
  if(has('rust-grater') && ++s.blood>=(has('surgeon')?4:5)){
    s.blood=0
    const power=r.combatHero.attack+(r.activeSets.has('mince')?r.combatHero.defense/2:0)
    const factor=s.rules.has(stitches) && r.enemy.hp<r.enemy.maxHp/2 ? stitches.factor : 1
    const dealt=extra(r,events,'blood',power*factor,poisoned)
    if(has('hot-sauce')){ignite(r);ignited=true}
    if(has('blood-type')&&!r.lifeStealBlocked){
      const amount=Math.min(r.combatHero.maxHp-r.hero.hp,Math.round(dealt*.15*r.healingMultiplier))
      if(amount>0){
        r.hero.hp+=amount
        events.push({type:'heal',amount,maxHpGrowth:0})
        r.emit('healing',{amount,source:'life_steal'})
      }
    }
  }
  // Matches and sauce can ignite on the same hit. Resolve a single blast after bleeding.
  if(ignited && poisoned && r.enemy.hp>0 && r.time+1e-9>=s.blastReady){
    s.blastReady=r.time+(s.rules.has(ferment)?ferment.cooldown:blast.cooldown)
    extra(r,events,'blast',r.combatHero.attack*blast.power)
  }
}
export function pulse(r,events){
  const s=r.status
  if(r.time===s.slowUntil)expireSlow(r)
  if(r.time===s.fireAt){
    extra(r,events,'fire',r.combatHero.attack*.25*s.fire*(s.owned.has('fuel-can')?1.5:1))
    s.fireAt+=1
    if(s.fireAt>s.expires+1e-9)s.fireAt=Infinity
  }
  if(r.time===s.poisonAt){
    extra(r,events,'poison',Math.max(1,r.enemy.maxHp*(r.isBoss? .002:.006)*s.poison*(r.activeSets.has('lab')?1.25:1)))
    s.poisonAt+=1
  }
}
