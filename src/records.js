import {trials} from './trials.js';
import {sets} from './sets.js'
import {evolutions,evolvedItems} from './evolutions.js';
import { HEROES } from './data.js'
import { inventoryStacks } from './inventory.js'

const key = 'magodurov.records.v1'
const awards = [
  ['first','Первый блин','Погибни до 10-го этажа.', (r,s)=>s.dead && r.floor<10],
  ['solo','Я сам','Пройди 50 этажей без второго шанса.', r=>r.cleared>=50 && !r.secondChanceUsed],
  ['sober','Трезвенник','Пройди 30 этажей без фласки.', (r,s)=>r.cleared>=30 && !s.flasks],
  ['loot','Синдром Плюшкина','Собери 20 разных наград.', r=>new Set(r.items).size>=20],
  ['platinum','Платина','Победи Вайтрана Тартаровича.', r=>r.defeatedBosses.has('boss-vaitran')],
  ['edition','Ещё одно переиздание','Победи Тодда Говардовича.', r=>r.defeatedBosses.has('boss-todd')],
  ['patch','Это не баг','Победи Хранителя запретного патча.', r=>r.defeatedBosses.has('boss-patch-keeper')],
  ['outfit','По феншую','Собери тайный комплект.',r=>r.activeSets?.size>0],
  ['evolution','Третий не лишний','Активируй эволюцию предмета.',r=>evolvedItems(r.items).size>0],
  ['chemist','Всё по рецепту','Вызови взрыв «Гремучей смеси».',(r,s)=>s.blast],
  ['return','Сдачи не надо','Усиль отражение или контратаку синергией.',(r,s)=>s.returned],
  ['outside','650 причин выйти на улицу','Доберись до 650-го этажа.', r=>r.floor>=650]
]
export function createBook(storage=()=>localStorage){
  let data={}, temporary=false
  try { data=JSON.parse(storage().getItem(key)) || {} } catch { temporary=true }
  const scores = {}
  for(const mode of ['plain','magic',...trials.map(t=>t.id)]){
    scores[mode]={}
    for(const id of Object.keys(HEROES)){
      const value=data[mode]?.[id]
      scores[mode][id]=Number.isSafeInteger(value)&&value>0?value:0
    }
  }
  scores.daily={}
  for(const [date,value] of Object.entries(data.daily??{})){
    if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isSafeInteger(value)&&value>0) scores.daily[date]=value
  }
  const unlocked=new Set(awards.map(a=>a[0]).filter(id=>Array.isArray(data.awards)&&data.awards.includes(id)))
  const known=new Set(sets.filter(set=>Array.isArray(data.sets)&&data.sets.includes(set.id)).map(set=>set.id))
  function save(){
    try { storage().setItem(key,JSON.stringify({...scores,sets:[...known],awards:[...unlocked]})); temporary=false }
    catch { temporary=true }
  }
  function track(){
    const s={dealt:0,taken:0,healed:0,bosses:0,skips:0,flasks:0,seconds:0,newAwards:[]}
    function update(r){
      const slot=r.daily?.date ?? r.heroId
      const board=scores[r.daily ? "daily" : r.trial?.id ?? (r.magic?'magic':'plain')]
      let changed=false
      if(r.cleared>(board[slot]??0)){
        board[slot]=r.cleared
        if(r.daily) for(const old of Object.keys(board).sort().slice(0,-7)) delete board[old]
        s.record=changed=true
      }
      if(!r.magic&&!r.trial) for(const [id,name,,test] of awards){
        if(!unlocked.has(id)&&test(r,s)){
          unlocked.add(id)
          s.newAwards.push(name)
          changed=true
        }
      }
      if(changed)save()
    }
    s.observe=(type,d,r)=>{
      if(type==='set_completed'&&!r.magic&&!r.trial&&!known.has(d.id)){
        known.add(d.id)
        save()
      }
      if(type==='hit' && d.status==='blast')s.blast=true
      if(type==='hit' && (d.synergies?.length || d.steelReflex))s.returned=true
      if(type==='hit') s[d.from==='hero'?'dealt':'taken']+=d.damage
      if(type==='healing'||type==='revived'){
        s.healed+=d.amount
        if(d.source==='flask')s.flasks++
      }
      if(type==='floor_cleared'&&r.isBoss) s[d.skipped?'skips':'bosses']++
      if(type==='defeat')s.dead=true
      if(['floor_started','floor_cleared','defeat','retreat'].includes(type))update(r)
    }
    return s
  }
  const note=()=>temporary?'Хранилище недоступно · только до закрытия игры':'Сохранено на этом устройстве'
  function menu(){
    return `<button class="leaderboard personal" data-action="records"><span class="eyebrow">♛ ЛИЧНЫЕ РЕКОРДЫ</span><span class="best-grid">${Object.entries(HEROES).map(([id,h])=>`<span>${h.name} <b>${scores.plain[id]||'—'}</b></span>`).join('')}</span><strong>Достижения · ${unlocked.size} / ${awards.length} ›</strong></button>`
  }
  function panel(){
    return `<div class="archive" role="dialog" aria-label="Личные рекорды"><h2>♛ Личные рекорды</h2><small>Пройдено этажей · ${note()}</small><div class="score-table"><b>Герой</b><b>Обычно</b><b>С кодом</b>${Object.entries(HEROES).map(([id,h])=>`<span>${h.name}</span><b>${scores.plain[id]||'—'}</b><b>${scores.magic[id]||'—'}</b>`).join('')}</div>
    <button class="set-library" data-action="sets">✦ Комплекты · ${known.size} / ${sets.length} ›</button><h3>Достижения · ${unlocked.size} / ${awards.length}</h3><small>Открываются в обычных забегах</small>
    <div class="history-scroll">${awards.map(([id,name,hint])=>`<article class="${unlocked.has(id)?'earned':''}"><b>${unlocked.has(id)?'★':'☆'} ${name}</b><br>${hint}</article>`).join('')}</div><button class="secondary" data-action="records-close">НАЗАД</button></div>`
  }
  return {menu,panel,track,note,known,best:(id,hero)=>scores[id]?.[hero]??0}
}

export function summary(r,s,icon,note){
  const clock=Math.floor(s.seconds/60)+':'+String(Math.floor(s.seconds%60)).padStart(2,'0')
  const stats=[['Время в бою',clock],['Побед над боссами',s.bosses],['Урон нанесён',s.dealt],['Урон получен',s.taken],['Восстановлено HP',s.healed],['Выпито фласок',s.flasks],['Боссов пропущено',s.skips],['Второй шанс',r.secondChanceUsed?'Да':'Нет']]
  return `<div class="archive defeat recap"><h2>${s.dead?'Башня оказалась выше.':'Забег завершён'}</h2>
  <small>${s.dead?'☠ '+r.enemyName+' · этаж '+r.floor:'Ты ушёл на своих двоих · этаж '+r.floor}</small>
  <div class="result"><span>${s.record?(r.daily?'♛ РЕКОРД ДНЯ':'♛ НОВЫЙ РЕКОРД ГЕРОЯ'):'ПРОЙДЕНО ЭТАЖЕЙ'}</span><strong>${r.cleared}</strong><p>${HEROES[r.heroId].name} · ${r.daily ? "Испытание дня · "+r.daily.label.slice(0,5) : r.trial?.name ?? (r.magic?'Забег с запретной магией':'Обычный забег')}</p></div>
  <div class="history-scroll">
  ${s.newAwards.length?`<article class="earned">★ ${s.newAwards.join(' · ')}</article>`:''}
  ${sets.filter(set=>r.activeSets?.has(set.id)).map(set=>`<article class="earned">✦ ${set.name}</article>`).join('')}
  <div class="run-totals">${stats.map(([label,value])=>`<span>${label} <b>${Math.round(value)||value}</b></span>`).join('')}</div>
  <h3>Моя сборка · ${r.items.length}</h3><div class="loot-grid">${inventoryStacks(r.items).map(({item,count})=>`<span>${icon(item.id)}<b>${count>=3 && evolutions[item.id]?"★":""}×${count}</b>${item.name}</span>`).join('')||'Без наград'}</div></div>
  <small>${note}</small><button class="gold" data-action="retry">↻ ${r.trial?"ПОВТОРИТЬ":"ЕЩЁ ЗАБЕГ"}</button><div class="result-actions"><button class="secondary" data-action="result-card">Карточка</button><button class="secondary" data-action="menu">В главное меню</button></div></div>`
}
