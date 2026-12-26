export const paths = [
  ['fire','Пироман','поджога','kid-matches'],
  ['poison','Токсиколог','яда','bad-yogurt'],
  ['blood','Мясник','кровотечения','rust-grater'],
  ['thorns','Мазохист','отражения','spike-sweater'],
  ['all','Универсал','всех эффектов','safety-textbook']
].map(([id,name,effect,icon])=>({id,name,icon,bonus:id==='all'?10:id==='blood'?35:40,effect}))

export function pendingPath(run) {
  return run.state==='ready' && (run.cleared===20 || run.deferredPath===true) && !run.path
}

export function choosePath(run,id) {
  if(!pendingPath(run) || !paths.some(path=>path.id===id)) return false
  run.deferredPath=false
  run.path=id
  return true
}

export function effectPower(id,kind,power) {
  const path=paths.find(p=>p.id===id)
  return path && (id===kind || id==='all') ? power*(100+path.bonus)/100 : power
}

function description(path){
  return '+'+path.bonus+'% к урону '+path.effect
}

export function pathSummary(run){
  const path=paths.find(p=>p.id===run.path)
  return path ? `<p class="inventory-help"><b>${path.name}</b> · ${description(path)}</p>` : ''
}

export function pathMenu(run,icon){
  const has=id=>run.items.includes(id)
  const cards=paths.map(p=>{
    const active=p.id!=='all' && (has(p.icon) || (p.id==='fire' && has('hot-sauce') && has('rust-grater')))
    return `<button class="trial-card path-card" data-action="path" data-path="${p.id}">
      ${icon(p.icon)}<span><strong>${p.name}</strong>${active?'<small>В сборке</small>':''}<br>${description(p)}</span>
    </button>`
  }).join('')
  return `<section class="archive trials paths"><small>ЭТАЖ 20 ПРОЙДЕН</small>
    <h2>Специализация</h2><div>Выбери один бонус до конца забега. Он действует и на будущие предметы.</div>
    ${cards}<small>Универсал усиливает все четыре эффекта, взрывы и контратаки. Обычные удары остаются прежними.</small></section>`
}
