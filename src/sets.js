export const contract = {
  id:'contract', name:'Полный трындец',
  items:['hungry-axe','debtor-boots','coward-armor'],
  hint:'Если задолжать всем демонам сразу, они начнут разбираться между собой.',
  joke:'Поздравляем. Теперь ты сам проклятие.',
  effect:'Договор мелким шрифтом. Первая копия каждой вещи комплекта теряет штраф. Бонусы остаются, повторы по полной цене.'
}

export const sets = [
  {
    id:'mince',name:'Полный фарш',items:['axe','offensive-shield','rust-grater'],
    hint:'Нарубить, натереть, прикрыться стулом.',
    effect:'Кровотечение наносит ещё 50% твоей защиты в виде урона.'
  },
  {
    id:'coder',name:'Программист',items:['strange-device','third-gen-relic','safety-textbook'],
    hint:'Два устройства и инструкция по выживанию.',
    effect:'Каждая десятая атака даёт ещё одно попадание с полным уроном.'
  },
  {
    id:'snack',name:'Ночной дожор',items:['elven-bread','bad-yogurt','feast'],
    hint:'Эльфы принесли выпечку, некромант накрыл стол. Молочка уже шевелится.',
    effect:'После победы восстанавливаешь 3% максимального HP. Пропуски не считаются.'
  },
  {
    id:'grill',name:'Шашлычная у Ашота',items:['kid-matches','fuel-can','argument-fork'],
    hint:'Подожги, подлей топлива и проверь готовность зубцами.',
    effect:'Горение складывается до четырёх раз вместо трёх.'
  },
  {
    id:'lab',name:'Санэпидемстанция',items:['bad-yogurt','culture','health-certificate'],
    hint:'Для разведения бактерий нужна справка о здоровье.',
    effect:'Яд наносит на 25% больше урона, в том числе боссам.'
  },
  {
    id:'hug',name:'Давай обнимемся',items:['spike-sweater','wire','armor'],
    hint:'Под шерстью броня, в подкладке колючая проволока.',
    effect:'Свитер отражает 30% урона прямых ударов вместо 20%.'
  },
  contract,
  {
    id:'debut',name:'Адский дебют',items:['hell-stove','toxic-fang','spite-glove'],
    hint:'Растопи печь, оскалься и сожми кулак. Все трое потребуют плату.',
    effect:'В каждом бою первое срабатывание каждого эффекта наносит двойной урон. Поджог, яд, кровотечение, взрыв, шипы и контратака считаются отдельно. Штрафы остаются.',
    joke:'Первое впечатление бывает смертельным.'
  }
]

export const hasContract = items => contract.items.every(id => items.includes(id))

export function checkSets(items,active,discover){
  const owned=new Set(items)
  for(const set of sets){
    if(!active.has(set.id) && set.items.every(id=>owned.has(id))){
      active.add(set.id)
      discover(set)
    }
  }
}
