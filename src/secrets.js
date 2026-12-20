export const rarities=[
 ['Обычный','#eee1e7',45],['Редкий','#69cfff',30],['Эпический','#d491ff',15],
 ['Легендарный','#ffca58',9],['Запретный','#ff6159',1]
];
export const codes=[
  {"id":"spell1","text":"MAMINCHAMPION","name":"Мамин чемпион","effect":"+25% максимального HP","description":"«Мама сказала, что ты победишь».","rank":0,"icon":"heart","effects":{"hp":1.25},"enabled":true,"scope":"start"},
  {"id":"spell2","text":"BIGBONK","name":"Большой удар","effect":"+20% наносимого урона","description":"«Иногда лучший аргумент — очень большой аргумент».","rank":0,"icon":"axe","effects":{"damage":1.2},"enabled":true,"scope":"start"},
  {"id":"spell3","text":"COFFEE","name":"Кофе архимага","effect":"+20% скорости атаки","description":"«Сон отменяется. Восхождение продолжается».","rank":0,"icon":"boots","effects":{"speed":1.2},"enabled":true,"scope":"start"},
  {"id":"spell4","text":"IRONPANTS","name":"Железные портки","effect":"+5 защиты","description":"«Защищают самое ценное».","rank":0,"icon":"armor","effects":{"armor":5},"enabled":true,"scope":"start"},
  {"id":"spell5","text":"LUCKYME","name":"Любимчик рандома","effect":"+5 рэроллов (всего 7)","description":"«Рандом сегодня в хорошем настроении».","rank":0,"icon":"crown","effects":{"rolls":5},"enabled":true,"scope":"start"},
  {"id":"spell6","text":"BLOODSUCKER","name":"Кровопийца","effect":"+10 процентных пунктов вампиризма","description":"«Зачем покупать зелья, если вокруг столько противников?»","rank":1,"icon":"counts-gift","effects":{"leech":0.1},"enabled":true,"scope":"start"},
  {"id":"spell7","text":"CRITICALERROR","name":"Критическая ошибка","effect":"20% шанс двойного урона. Крит ЛЦУ имеет приоритет","description":"«Ошибка в расчётах. В твою пользу».","rank":1,"icon":"laser-designator","effects":{"crit":0.2},"enabled":true,"scope":"start"},
  {"id":"spell8","text":"RICHGOBLIN","name":"Богатый гоблин","effect":"Случайный легендарный предмет на старте","description":"«Сертифицировано гильдией мошенников».","rank":1,"icon":"crown","effects":{"pool":"legendary","count":1},"enabled":true,"scope":"start"},
  {"id":"spell9","text":"NOTTODAY","name":"Только не сегодня","effect":"Один раз восстанавливает 20% максимального HP при смертельном ударе","description":"«Смерть попросили зайти попозже».","rank":1,"icon":"heart","effects":{"save":true},"enabled":true,"scope":"start"},
  {"id":"spell10","text":"DOUBLECAST","name":"Двойная магия","effect":"15% шанс дополнительного попадания с полным уроном","description":"«Первого раза явно было недостаточно».","rank":1,"icon":"strange-device","effects":{"multi":0.15},"enabled":true,"scope":"start"},
  {"id":"spell11","text":"GODBLESSME","name":"Благословение свыше","effect":"+50% максимального HP","description":"«На этот раз молитвы действительно услышали».","rank":2,"icon":"heart","effects":{"hp":1.5},"enabled":true,"scope":"start"},
  {"id":"spell12","text":"BERSERKER","name":"Берсерк","effect":"+50% наносимого урона","description":"«Дипломатия временно недоступна».","rank":2,"icon":"axe","effects":{"damage":1.5},"enabled":true,"scope":"start"},
  {"id":"spell13","text":"MATRIX","name":"Вне системы","effect":"+50% скорости атаки","description":"«Законы башни — всего лишь рекомендации».","rank":2,"icon":"boots","effects":{"speed":1.5},"enabled":true,"scope":"start"},
  {"id":"spell14","text":"GOBLINAPPROVED","name":"Одобрено гоблинами","effect":"Три случайных редких предмета на старте","description":"«Гоблины рекомендуют. Бухгалтерия возражает».","rank":2,"icon":"safety-textbook","effects":{"pool":"rare","count":3},"enabled":true,"scope":"start"},
  {"id":"spell15","text":"ITJUSTWORKS","name":"Оно просто работает","effect":"Выбор одного из трёх легендарных предметов на старте","description":"«Теперь в юбилейном издании».","rank":3,"icon":"reissue-scroll","effects":{"pool":"legendary","count":3,"choice":true},"enabled":true,"scope":"start"},
  {"id":"spell16","text":"FPS30","name":"Кинематографическая мощь","effect":"+100% наносимого урона, −30% итоговой скорости атаки","description":"«Великая мощь. Кинематографическая производительность».","rank":3,"icon":"crown","effects":{"damage":2,"speed":0.7},"enabled":true,"scope":"start"},
  {"id":"spell17","text":"WANTED5","name":"Особо опасен","effect":"+10% урона, скорости атаки и максимального HP","description":"«Пять звёзд. Ни одного хорошего отзыва».","rank":3,"icon":"sixth_star","effects":{"hp":1.1,"damage":1.1,"speed":1.1},"enabled":true,"scope":"start"},
  {"id":"spell18","text":"IDDQD","name":"Почти бессмертие","effect":"+200% максимального HP","description":"«Смерть не поддерживается текущей версией».","rank":4,"icon":"heart","effects":{"hp":3},"enabled":true,"scope":"start"},
  {"id":"spell19","text":"IDKFA","name":"Полная экипировка","effect":"Три случайных легендарных предмета на старте","description":"«Зачем искать экипировку, если можно начать с ней?»","rank":4,"icon":"crown","effects":{"pool":"legendary","count":3},"enabled":true,"scope":"start"},
  {"id":"spell20","text":"MAGODUR","name":"Истинный магодур","effect":"+50% урона, скорости атаки и максимального HP","description":"«Башня допустила административную ошибку».","rank":4,"icon":"crown","effects":{"hp":1.5,"damage":1.5,"speed":1.5},"enabled":true,"scope":"start"}
];
export function rollCode(random=Math.random,level){
 let ticket=random()*100;
 const rank=level??rarities.findIndex(([, ,weight])=>(ticket-=weight)<0);
 const pool=codes.filter(c=>c.enabled&&c.rank===rank);
 return pool[Math.floor(random()*pool.length)];
}
const key='tower.secrets.v1';
export function collection(storage=()=>globalThis.localStorage){
 const known=new Map();
 try{
  const data=JSON.parse(storage().getItem(key));
  for(const c of codes){
   const x=data?.[c.id];
   if(x&&['found','entered'].includes(x.source)&&Number.isFinite(x.first)&&
     [x.found,x.used].every(n=>Number.isSafeInteger(n)&&n>=0))known.set(c.id,x);
  }
 }catch{}
 function note(c,action){
  const fresh=!known.has(c.id);
  const entry=known.get(c.id)??{source:action,first:Date.now(),found:0,used:0};
  if(action==='found'||action==='used')entry[action]++;
  known.set(c.id,entry);
  try{storage().setItem(key,JSON.stringify(Object.fromEntries(known)))}catch{}
  return fresh;
 }
 function find(value){
  if(typeof value!=='string'||value.length>40)return;
  return codes.find(c=>c.enabled&&c.text===value.trim().toUpperCase());
 }
 return {known,note,find,clear(){known.clear();try{storage().removeItem(key)}catch{}}};
}
export function applyCode(run,code,source){
 if(run.trial||run.mode==='cheat'||run.floor||run.cleared||run.state!=='ready'||!code?.enabled)return;
 run.mode='cheat';
 run.magic={id:code.id,rank:code.rank,source,...code.effects};
 const m=run.magic,h=run.hero;
 h.hp=h.maxHp=Math.round(h.maxHp*(m.hp??1));
 h.defense+=m.armor??0;
 h.lifeStealRate+=m.leech??0;
 run.rerollsRemaining+=m.rolls??0;
 if(!m.pool)return;
 const offers=[];
 for(let i=0;i<m.count;i++){
  const pool=run.eventItemPool(m.pool,1).filter(x=>!offers.includes(x));
  if(!pool.length)break;
  const item=pool[Math.floor(run.rng()*pool.length)];
  if(m.choice)offers.push(item);else run.applyReward(item);
 }
 if(offers.length){run.state='starter';run.offers=offers}
}
export function chooseStarter(run,id){
  if(run?.state!=='starter'||!run.magic?.choice)return false;
  const item=run.offers.find(x=>x.id===id);
  if(!item||!run.eventItemPool(run.magic.pool,1).includes(item))return false;
  run.applyReward(item);
  run.offers=[];
  run.state='ready';
  return true;
}
export function discover(run,book,forced){
 if(!run.pendingCode||run.mode==='cheat')return;
 const floor=run.pendingCode;
 run.pendingCode=null;
 const code=forced??rollCode();
 const fresh=book.note(code,'found');
 run.discovery={floor,id:code.id,rank:code.rank,fresh};
 run.emit('secret_code_discovered');
 return {code,fresh};
}
