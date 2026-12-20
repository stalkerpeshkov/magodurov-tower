export const evolutions = {
  axe: ['Топор, который смог', 'Удары игнорируют 10% брони врага'],
  armor: ['Броня с Авито', '−20% урона первого прямого удара за бой'],
  boots: ['Кроссовки последней надежды', '5% уклонения от прямых ударов'],
  'hustle-socks': ['Носки сверхзвука', 'Каждая 10-я атака даёт ещё один удар'],
  'argument-fork': ['Столовый прибор апокалипсиса', '5% шанса на критический удар ×2']
}

export function copies(items,id) {
  return items.reduce((n,item)=>n+Number(item===id),0)
}

export function evolvedItems(items) {
  return new Set(Object.keys(evolutions).filter(id=>copies(items,id)>=3))
}

export function evolutionLabel(item,items) {
  const rule=evolutions[item.id]
  if(!rule)return item.joke
  const n=copies(items,item.id)
  if(n>=3)return '★ '+rule[0]
  return (n===2?'★ 3/3 · ':'Эволюция '+(n+1)+'/3 · ')+rule[1]
}

export function evolutionDetails(id,count) {
  const rule=evolutions[id]
  if(!rule)return ''
  const title=count>=3?'★ '+rule[0]:'Эволюция '+count+'/3'
  return `<div class="evolution-note${count>=3?' evolved':''}"><b>${title}</b> · ${rule[1]}</div>`
}
