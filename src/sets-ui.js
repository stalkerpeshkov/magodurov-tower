import {sets} from './sets.js'
import {REWARD_BY_ID} from './data.js'

function recipe(set,icon,owned){
  return '<div class="recipe">'+set.items.map(id=>{
    const missing=owned&&!owned.has(id)
    return `<div class="${missing?'missing':''}">${icon(id)}<span>${missing?'Нужен · ':''}${REWARD_BY_ID[id].name}</span></div>`
  }).join('')+'</div>'
}

export function setJournal(known,icon){
  const entries=sets.map((set,index)=>known.has(set.id)?
    `<article class="earned"><b>★ ${set.name}</b>${recipe(set,icon)}${set.effect}${set.joke?'<br><i>'+set.joke+'</i>':''}</article>`:
    `<article><b>✧ Тайный комплект №${index+1}</b><br>${set.hint}</article>`).join('')
  return `<div class="archive" role="dialog" aria-label="Комплекты"><h2>Комплекты · ${known.size} / ${sets.length}</h2>
    <small>Собери три разных предмета за один забег.<br>Рецепты сохраняются, бонусы действуют до конца забега.<br>Рецепты открываются в обычных забегах.</small>
    <div class="history-scroll">${entries}</div>
    <button class="secondary" data-action="records">К РЕКОРДАМ</button></div>`
}

export function activeRecipes(run,icon,known=new Set()){
  const owned=new Set(run.items)
  const cards=sets.map(set=>{
    const active=run.activeSets?.has(set.id)
    if(!active&&(!known.has(set.id)||set.items.filter(id=>owned.has(id)).length!==2))return ''
    return `<article class="set-card"><b>${active?'★':'2/3 ·'} ${set.name}</b>${recipe(set,icon,owned)}${set.effect}</article>`
  }).join('')
  return cards?'<h3 class="inventory-section-title">КОМПЛЕКТЫ</h3>'+cards:''
}