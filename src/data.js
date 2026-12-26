import { builds, finishers, buildCurses } from './builds.js';
// Временный баланс первого прототипа. Стартовая экипировка уже учтена в stats.
export const HEROES = {
  barbarian: { id: 'barbarian', passiveName: 'А вот теперь обидно', passiveDescription: 'При здоровье ниже 35% урон увеличивается на 20%.', passiveJoke: 'Джекилу больно. Теперь очередь Хайда!', damageLabel: 'ВАРВАР · ФИЗИЧЕСКИЙ УРОН', equipmentIcons: ['axe', 'armor'], name: 'Борис Бей', role: 'Сила есть. Магия подождёт.', color: '#ffab57', stats: { maxHp: 160, attack: 19, defense: 5, speed: 0.9 }, equipment: ['Ржавый топор', 'Потёртый нагрудник'] },
  mage: { id: 'mage', passiveName: 'Научный тык', passiveDescription: 'Каждая третья атака игнорирует защиту врага. Действует на оба попадания мультикаста.', passiveJoke: 'Если теория не работает, добавь огня.', damageLabel: 'МАГ · МАГИЧЕСКИЙ УРОН', equipmentIcons: ['staff', 'book'], name: 'Профессор Пыхтин', role: 'Взрывы решают всё. Почти.', color: '#cf91ff', stats: { maxHp: 128, attack: 17, defense: 3, speed: 1.35 }, equipment: ['Трещащий посох', 'Учебник колдовства'] },
  archer: { id: 'archer', passiveName: 'Второе дыхание', passiveDescription: 'После десяти атак скорость возрастает на 10% до конца боя. Мультикаст считается одной атакой.', passiveJoke: 'Разогрелся. Теперь бы обратно в душ.', damageLabel: 'ЛУЧНИК · ФИЗИЧЕСКИЙ УРОН', equipmentIcons: ['compound-bow', 'bathrobe'], name: 'Астарионэль', role: 'Из душа. Сразу в душу.', color: '#bbdf60', stats: { maxHp: 144, attack: 13, defense: 3, speed: 1.65 }, equipment: ['Блочный лук', 'Банный халат'] },
  succubus: { id: 'succubus', name: 'Леди Лайк', damageLabel: 'МАГИЧЕСКИЙ УРОН · СУККУБ', role: 'Твоё сердечко уже моё.', description: 'Пришла в башню за вечной молодостью и хорошим светом. Чужую жизненную силу принимает за донаты.', passiveName: 'Жажда внимания', passiveDescription: 'Вампиризм 6%. Избыток лечения от ударов даёт до +2 HP к максимуму за этаж. Подарок Графа даёт +3 п.п. за копию, максимум три копии.', passiveJoke: 'Каждый лайк продлевает жизнь.', baseLifeSteal: 0.06, overhealToMaxHp: true, color: '#ed83b7', stats: { maxHp: 130, attack: 16, defense: 2, speed: 1.35 }, equipment: ['Селфи-палка', 'Корсет роковой ошибки'], equipmentIcons: ['selfie-stick', 'succubus-corset'] },
};
export const ENEMIES = [
  { id: 'mushroom', name: 'Грибной сектант', stats: { maxHp: 75, attack: 10, defense: 2, speed: 0.75 } },
  { id: 'goblin', name: 'Гоблин-коуч', stats: { maxHp: 64, attack: 9, defense: 1, speed: 1 } },
  { id: 'skeleton', name: 'Скелет-бюрократ', stats: { maxHp: 88, attack: 12, defense: 3, speed: 0.65 } },
  { id: 'orc-masseur', name: 'Орк-массажист', minFloor: 6, spriteSize: 191, spriteX: 262, stats: { maxHp: 100, attack: 14, defense: 1, speed: 0.45 } },
  { id: 'rat-storekeeper', name: 'Крыса-кладовщик', minFloor: 6, spriteSize: 183, spriteX: 262, stats: { maxHp: 68, attack: 8, defense: 0, speed: 1.15 } },
  { id: 'mimic-discount', name: 'Мимик-дисконт', minFloor: 6, spriteSize: 183, spriteX: 262, stats: { maxHp: 100, attack: 7, defense: 5, speed: 0.5 } },
  { id: 'fairy-support', name: 'Фея техподдержки', minFloor: 11, spriteSize: 170, spriteX: 262, stats: { maxHp: 52, attack: 7, defense: 1, speed: 1.3 } },
  { id: 'expired-knight', name: 'Рыцарь просроченного ордена', minFloor: 11, spriteSize: 191, spriteX: 262, stats: { maxHp: 84, attack: 10, defense: 6, speed: 0.5 } },
  { id: 'slime-sommelier', name: 'Слизень-сомелье', minFloor: 11, spriteSize: 183, spriteX: 262, stats: { maxHp: 96, attack: 9, defense: 0, speed: 0.7 } },
  { id: 'sarcastic-kim', name: 'Еxxчий Ким', rarity: 'rare', weight: 0.2, minFloor: 16, spriteSize: 191, spriteX: 262, stats: { maxHp: 90, attack: 11, defense: 2, speed: 0.7 } },
  { id: 'lady-pronhabl', name: 'Госпожа Пронхабл', rarity: 'rare', weight: 0.2, minFloor: 16, spriteSize: 191, spriteX: 262, stats: { maxHp: 96, attack: 10, defense: 3, speed: 0.8 } },
  { id: 'irkutsk-seal', name: 'Иркутский тюлень', rarity: 'rare', weight: 0.2, minFloor: 5, spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'madame-kandibober', name: 'Мадам Кандибобер', rarity: 'rare', weight: 0.2, minFloor: 5, spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'omsk-bird', name: 'Омская птица', rarity: 'rare', weight: 0.2, minFloor: 5, spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'stump-tollkeeper', name: 'Сборщик косарей', rarity: 'rare', weight: 0.2, minFloor: 5, spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'district-duo', name: 'Эксперты с района', rarity: 'rare', weight: 0.2, minFloor: 5, spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'igor-daughter', name: 'Дочь Игоря', rarity: 'rare', weight: 0.2, minFloor: 15, windows: [[15,19],[51,55]], secondSprite: 'igor-daughter-rage', skillName: 'Вся в отца', mechanic: 'При 50% здоровья и ниже растут мышцы и усы. Характеристики остаются прежними.', spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'underground-dweller', name: 'Подземный житель', rarity: 'rare', weight: 0.2, minFloor: 5, spriteSize: 183, spriteX: 262, stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'goblin-padla', name: 'Гоблин-падла', minFloor: 31, spriteSize: 187, spriteX: 262, skillName: 'Подлый удар', mechanic: 'Начинает бой с одной быстрой атаки, затем атакует с обычной скоростью.', ability: { kind: 'ambush' }, stats: { maxHp: 64, attack: 7, defense: 2, speed: 1.1 } },
  { id: 'spiked-hedgehog', name: 'Бронежопый шипастик', rarity: 'rare', weight: 0.2, minFloor: 31, spriteSize: 185, spriteX: 262, skillName: 'Колючий ответ', mechanic: 'Возвращает 20% фактически потерянного HP. Общий ответ за одну атаку героя ограничен собственной атакой шипастика до брони. Мультикаст делит этот лимит. Броня и уклонение работают, вампиризм разрешён.', ability: { kind: 'thorns', rate: 0.2 }, stats: { maxHp: 104, attack: 10, defense: 7, speed: 0.5 } },
  { id: 'pharmacy-narcomage', name: 'Аптечный наркомаг', minFloor: 31, spriteSize: 191, spriteX: 262, skillName: 'Экстренная микстура', mechanic: 'Один раз восстанавливает 30% максимального HP, если пережил попадание и здоровье стало ниже 25%. Смертельный удар лечение не запускает.', ability: { kind: 'emergency-heal', threshold: 0.25, healRate: 0.3 }, stats: { maxHp: 80, attack: 9, defense: 2, speed: 0.8 } },
  { id: 'patient-berserker', name: 'Терпила-берсерк', minFloor: 51, spriteSize: 191, spriteX: 262, skillName: 'Терпение лопнуло', mechanic: 'После каждых трёх атак героя, если выжил, отвечает ударом силой 150% собственной атаки. Мультикаст считается одной атакой. Ответ заменяет ближайшую обычную атаку; броня и уклонение работают.', ability: { kind: 'counter', every: 3, scale: 1.5 }, stats: { maxHp: 100, attack: 12, defense: 2, speed: 0.6 } },
  { id: 'doctor-malakhrenov', name: 'Доктор Малахренов', rarity: 'rare', weight: 0.2, minFloor: 51, spriteSize: 191, spriteX: 262, skillName: 'Лечение по записи', mechanic: 'Во время боя уменьшает лечение на 60%, включая фласку, вампиризм и рост максимального HP от него. Фласка лечит 30% максимума вместо 75%. Второй шанс, награды и послебоевое лечение не ослабляются.', ability: { kind: 'healing-suppression', multiplier: 0.4 }, stats: { maxHp: 80, attack: 9, defense: 3, speed: 0.75 } },
  { id: 'reflection-knight', name: 'Рыцарь отражения', rarity: 'rare', weight: 0.2, minFloor: 71, spriteSize: 191, spriteX: 262, skillName: 'Зеркальная стойка', mechanic: 'Каждая третья атака героя наносит на 50% меньше урона. Если рыцарь выжил, он отвечает ударом силой своей атаки вместо ближайшей обычной атаки. Все попадания мультикаста входят в одну атаку; вампиризм разрешён.', ability: { kind: 'mirror', every: 3, damageScale: 0.5 }, stats: { maxHp: 96, attack: 11, defense: 6, speed: 0.6 } },
  { id: 'almost-immortal-grandpa', name: 'Дед Бессмертный (почти)', rarity: 'rare', weight: 0.2, minFloor: 71, spriteSize: 191, spriteX: 262, skillName: 'Рано хоронишь', mechanic: 'Дважды переживает смертельное попадание и восстанавливает 80% максимального HP. После каждого спасения получает +15% исходной атаки и +10% исходной скорости. Третье смертельное попадание окончательное.', ability: { kind: 'last-stand', saves: 2, healRate: 0.8, attackBonus: 0.15, speedBonus: 0.1 }, stats: { maxHp: 58, attack: 9, defense: 2, speed: 0.65 } },
];
export const enemiesForFloor = floor => ENEMIES.filter(enemy => (enemy.minFloor ?? 1) <= floor &&
  (!enemy.windows || enemy.windows.some(([from,to]) => floor >= from && floor <= to)));
export const BOSSES = [
  { id: 'boss-false-king', name: 'Барон Самозван', arena: 'arena-throne', quote: 'Корону купил. Подданных забыл.', mechanic: 'Каждый третий удар наносит ×1,6 урона.', skill: 'heavy-strike', stats: { maxHp: 92, attack: 11, defense: 3, speed: 0.66 } },
  { id: 'boss-fungal-pope', name: 'Верховный гриб', arena: 'arena-catacombs', quote: 'Ты ещё не вступил в нашу грибницу?', mechanic: 'После каждой третьей атаки получает щит на 10% своего максимального HP.', skill: 'spore-shield', stats: { maxHp: 85, attack: 10, defense: 2, speed: 0.72 } },
  { id: 'boss-necro-auditor', name: 'Некроаудитор', arena: 'arena-laboratory', quote: 'За смерть без декларации — штраф.', mechanic: 'При половине HP один раз входит в ярость: +20% атаки и +25% скорости.', skill: 'audit-rage', stats: { maxHp: 88, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'boss-hod-kotami', name: 'ХОД КОТАМИ', tribute: 'Гостевой босс · подкаст «Ход Котами»', arena: 'arena-throne', quote: 'Пятый удар? Обсудим после выпуска.', mechanic: 'Каждый пятый удар героя проходит мимо и не наносит урона.', skill: 'fifth-dodge', stats: { maxHp: 78, attack: 10, defense: 2, speed: 0.85 } },
];
// Особые боссы заменяют обычную встречу по фиксированным этажам или периоду.
export const SPECIAL_BOSSES = [
  {
    id:'boss-todd', name:'Тодд Говардович', floors:[80], arena:'arena-todd',
    spriteX:258, spriteSize:198, tribute:'Особый босс',
    description:'Легендарный торговец магическими свитками. Уже много лет продаёт один и тот же свиток с изображением заснеженной горы, каждый раз уверяя покупателей, что перед ними совершенно новое издание.',
    quote:'Оно просто работает!',
    otherQuotes:['А теперь специальное издание!', 'Это не баг, это особенность', 'Купи ещё один свиток', 'Теперь с улучшенными текстурами', 'Шестнадцать раз больше деталей!', 'Новая версия. Старые приключения', 'Обновление бесплатное. Почти', 'В следующий раз всё будет ещё лучше'],
    skill:'it_just_works', skillName:'Оно просто работает',
    mechanic:'При снижении здоровья до 75%, 50% и 25% получает случайное усиление. Каждый эффект может сработать только один раз за бой.',
    stats:{maxHp:114.64,attack:10.2095,defense:3.06,speed:0.8/1.302},
  },
  {
    id:'boss-patch-keeper', name:'Хранитель запретного патча', floors:[90], arena:'arena-keeper',
    spriteX:258, spriteSize:198, tribute:'Особый босс',
    description:'Безумный маг-разработчик, бесконечно переписывающий законы башни. Вооружён зачарованной клавиатурой, свитком изменений и непоколебимой уверенностью в том, что любой успешный герой нуждается в срочном ослаблении.',
    quote:'Если твоя сборка работает, значит, я ещё не выпустил следующий патч',
    otherQuotes:['Твоя сборка требует ребаланса','Работает? Исправим','Это слишком эффективно. Уже исправляю','Согласно телеметрии, ты слишком хорошо себя чувствуешь','Вампиризм? Интересная идея. Была','Изменения вступают в силу немедленно','Игроки просили баланс. Игроки получат баланс','Обновление содержит незначительные изменения','Предыдущая версия была слишком доброй','Спасибо за участие в тестировании'],
    skill:'ruthless_rebalance', skillName:'Лютое ребалансиво',
    mechanic:'Каждые 5 секунд боя выпускает новый патч, временно ослабляющий одну из характеристик героя.',
    stats:{maxHp:134.1,attack:9.4546,defense:3.36,speed:0.9/1.344},
  },
  {
    id: 'boss-vice-city-duo', name: 'Гастролёры из Вайс-Сити', floors: [70],
    arena: 'arena-throne', spriteX: 265, spriteSize: 191,
    description: 'Криминальная парочка из далёких земель Леониды. Каким-то образом оказались в башне, где быстро выяснили, что местное законодательство совершенно не готово к их появлению. Магия магией, а огнестрельное оружие никто не отменял',
    quote: 'Они так долго ждали релиза, что решили ограбить другую игру',
    lines: [
      'Нам просто нужны деньги на предзаказ', 'Мы из другой игры. Но там пока всё сложно',
      'Милый, кажется, мы свернули не туда', 'Ничего личного. Это сюжетное задание',
      'Даже здесь нас достали побочные квесты', 'Башня? А открытый мир будет?',
      'Не переживай, после смерти загрузишь последнее сохранение', 'Только не говори, что релиз опять перенесли',
    ],
    skill: 'wanted_level', skillName: 'Пять звёзд розыска',
    mechanic: 'Каждые 4 секунды боя получают одну звезду розыска. Каждая звезда увеличивает наносимый урон на 10%. Максимум — пять звёзд',
    stats: {maxHp: 102.18, attack: 9.483, defense: 2, speed: 0.85 / 1.26},
  },
  {
    id: 'boss-vaitran', name: 'Вайтран Тартарович', floors: [50], arena: 'arena-throne',
    tribute: 'Гостевой босс', spriteX: 260, spriteSize: 196,
    description: 'Хранитель древних консолей, повелитель эксклюзивов и защитник кинематографической частоты кадров. Искренне убеждён, что всё выше 30 FPS — излишество.',
    skill: 'console_optimization', skillName: 'Консольная оптимизация',
    mechanic: 'Каждая третья атака героя увеличивает время до его следующей атаки на 0,6 секунды.',
    stats: {maxHp: 96, attack: 10, defense: 3, speed: 0.75},
    quote: 'Тридцати кадров тебе вполне достаточно.',
    otherQuotes: [
      'Это не лаги. Это художественный замысел.', 'На моей консоли всё прекрасно работает.',
      'Зачем тебе столько кадров? Ты что, их коллекционируешь?', 'Эксклюзивы сами себя не защитят.',
      'Оптимизацию завезут в следующем патче.', 'Зато никаких проблем с шейдерами.',
      'Раньше на три гигабайта целые миры помещались.'
    ]
  },
  { id: 'boss-folika', name: 'Верховная жрица Фолика', every: 100, arena: 'arena-catacombs', quote: 'Чем крепче здоровье, тем щедрее подношение.', skillName: 'Двойное благословение', mechanic: 'Каждая вторая атака — два попадания по 65% силы. К силе атаки добавляется 1% максимума HP героя в начале боя. Броня и снижение урона работают. Вампиризм разрешён.', skill: 'double-blessing', heroHpRate: 0.01, doubleHitScale: 0.65, spriteSize: 215, spriteX: 254, stats: { maxHp: 260, attack: 10, defense: 3, speed: 0.7 } },
  { id: 'boss-baby-wolf', name: 'Малыш Вольф', floors: [60, 650], arena: 'arena-black-abyss', quote: '650 этажей прошёл. А ты до меня дойдёшь?', skillName: 'Кровь не донат', mechanic: 'Вампиризм не работает. Здесь сердечки не принимают. Подарок Графа и Жажда внимания не лечат и не увеличивают максимум HP.', skill: 'no-life-steal', spriteSize: 215, spriteX: 254, stats: { maxHp: 100, attack: 11, defense: 3, speed: 0.7 } },
];
export function bossForFloor(floor) {
  if (!Number.isInteger(floor) || floor < 10 || floor % 10 !== 0) return null;
  return SPECIAL_BOSSES.find(boss => boss.floors?.includes(floor) || (boss.every && floor % boss.every === 0)) ?? BOSSES[(floor / 10 - 1) % BOSSES.length];
}

export const REWARDS = [
  { id: 'sturdy-flask', art: 'sturdy-flask', tier: 'rare', weight: 0.05, name: 'Добротная фласка', effect: '+1 зелье в запас (максимум 2). Используй в бою: лечение 75% максимального HP', joke: 'На чёрный день. Он уже наступил.', consumable: { capacity: 2, startCount: 1, healRate: 0.75 }, effects: [] },
  { id: 'safety-textbook', art: 'safety-textbook', tier: 'rare', weight: 0.115, minFloor: 15, unique: true, maxCopies: 1, name: 'Учебник ОБЖ', effect: 'Можно выбрать один предмет чужого класса до конца забега', joke: 'Основы Безрассудной Жизнедеятельности.', effects: [] },
  { id: 'laser-designator', art: 'laser-designator', tier: 'rare', weight: 0.175, minFloor: 5, heroes: ['archer'], unique: true, maxCopies: 1, name: 'Лазерный целеуказатель', effect: 'Каждый третий удар — критический: ×3 урона', joke: 'Древняя эльфийская технология. Батарейки отдельно.', effects: [{ stat: 'criticalEvery', set: 3 }, { stat: 'criticalMultiplier', set: 3 }] },
  { id: 'offensive-shield', art: 'offensive-shield', tier: 'rare', weight: 0.175, minFloor: 5, heroes: ['barbarian'], unique: true, maxCopies: 1, name: 'Наступательный щит', effect: 'Каждый удар: дополнительный урон равен 50% текущей защиты', joke: 'Садиться уже поздно. Защищайся.', effects: [{ stat: 'armorDamageRate', set: 0.5 }] },
  { id: 'favorite-toy', art: 'favorite-toy', tier: 'rare', weight: 0.175, minFloor: 5, heroes: ['succubus'], unique: true, maxCopies: 1, name: 'Любимая игрушка', effect: 'При падении HP ниже 20% лечит на 25% максимума. Перезарядка 11 этажей. От смертельного удара не спасает.', joke: 'Иногда для счастья нужно совсем немного овощей.', effects: [] },
  { id: 'bowel-curse', art: 'bowel-curse', tier: 'rare', weight: 0.175, minFloor: 5, heroes: ['mage'], unique: true, maxCopies: 1, name: 'Порча на понос', effect: 'Урон противника −25% в каждом бою', joke: 'Противнику не по себе. Очень не по себе.', effects: [{ stat: 'enemyDamageMultiplier', set: 0.75 }] },
  { id: 'axe', icon: '⚔', name: 'Топор внушения', effect: '+4 к атаке', joke: 'Весомый аргумент в любом споре.', stat: 'attack', value: 4 },
  { id: 'armor', icon: '⬟', name: 'Броня самомнения', effect: '+2 к защите', joke: 'Пробить сложно. Переубедить невозможно.', stat: 'defense', value: 2 },
  { id: 'heart', icon: '♥', name: 'Запасное мужество', effect: '+30 к максимальному и текущему HP', joke: 'Теперь страшно немного дольше.', effects: [{ stat: 'maxHp', add: 30 }, { stat: 'hp', add: 30 }] },
  { id: 'boots', icon: 'ϟ', name: 'Тапки паникёра', effect: '+0,15 атаки в секунду', joke: 'Беги, пока не передумал.', stat: 'speed', value: 0.15 },
  { id: 'potion', icon: '✚', name: 'Зелье «И так сойдёт»', effect: 'Лечение: 20% максимума HP, минимум 45; +1 к защите', joke: 'Побочные эффекты: желание жить.', effects: [{ stat: 'hp', add: 45, maxHpRate: 0.2 }, { stat: 'defense', add: 1 }] },
  { id: 'feast', icon: '❋', name: 'Обед некроманта', effect: 'Лечение: 30% максимума HP, минимум 75', joke: 'Свежесть — понятие относительное.', stat: 'hp', value: 75, healRate: 0.3 },
  { id: 'argument-fork', art: 'argument-fork', tier: 'common', name: 'Вилка последнего аргумента', effect: '+2 к атаке', joke: 'Дипломатия закончилась на первом зубце.', stat: 'attack', value: 2 },
  { id: 'confidence-pot', art: 'confidence-pot', tier: 'common', name: 'Кастрюля уверенности', effect: '+1 к защите; +6 к максимальному и текущему HP', joke: 'В голове пусто. Снаружи — металл.', effects: [{ stat: 'defense', add: 1 }, { stat: 'maxHp', add: 6 }, { stat: 'hp', add: 6 }] },
  { id: 'hustle-socks', art: 'hustle-socks', tier: 'common', name: 'Носки суеты', effect: '+0,05 атаки в секунду', joke: 'Теперь паниковать можно быстрее.', stat: 'speed', value: 0.05 },
  { id: 'health-certificate', art: 'health-certificate', tier: 'common', name: 'Справка «Практически здоров»', effect: '+15 к максимальному и текущему HP', joke: 'Врач тебя не видел, но настроен оптимистично.', effects: [{ stat: 'maxHp', add: 15 }, { stat: 'hp', add: 15 }] },
  { id: 'suspicious-broth', art: 'suspicious-broth', tier: 'common', name: 'Бульон из подозрительного', effect: 'Восстанавливает 20% максимального HP', joke: 'Не спрашивай, из кого. Ешь, пока не спросило тебя.', stat: 'hp', value: 0, healRate: 0.2 },
  { id: 'elven-bread', art: 'elven-bread', tier: 'rare', weight: 0.1, name: 'Хлеб эльфов', effect: 'Полностью восстанавливает HP; +0,15 атаки в секунду', joke: 'Одного кусочка хватит. Но ты уже съел всё.', effects: [{ stat: 'hp', fullHeal: true }, { stat: 'speed', add: 0.15 }] },
  { id: 'fate-scroll', art: 'fate-scroll', tier: 'mythic', weight: 0.002, skipFloor: true, name: 'Свиток обхода судьбы', effect: 'Пропускает следующий этаж, даже босса, и сразу открывает выбор награды', joke: 'Этот бой мог быть письмом.', effects: [] },
];
export const SPECIAL_REWARDS = [
  { id: 'reissue-scroll', art: 'reissue-scroll', rarity: 'legendary', unique: true, maxCopies: 1,
    requiresBoss: 'boss-todd', name: 'Свиток переиздания',
    effect: '25% на вторую копию обычного предмета, если он не уникальный',
    joke: 'Вы уже покупали это. Но теперь с улучшенными текстурами.', effects: [] },
  { id: 'sixth_star', art: 'sixth_star', rarity: 'legendary', unique: true, maxCopies: 1,
    requiresBoss: 'boss-vice-city-duo', name: 'Шестая звезда',
    effect: 'Каждые 5 секунд боя наносимый урон увеличивается на 5%. Максимальный бонус — 30%. После завершения боя усиление сбрасывается',
    joke: 'Когда пяти уже недостаточно', effects: [] },
  { id: 'third-gen-relic', art: 'third-gen-relic', rarity: 'legendary', unique: true, maxCopies: 1,
    requiresBoss: 'boss-vaitran', name: 'Реликвия третьего поколения',
    effect: '+50% наносимого урона, −30% скорости атаки', joke: 'Великая мощь. Кинематографическая производительность.',
    effects: [{stat: 'damageMultiplier', multiply: 1.5}, {stat: 'speed', multiply: 0.7}] },
  { id: 'folya-blessing', art: 'folya-blessing', rarity: 'legendary', minFloor: 20, weight: 0.1, unique: true, maxCopies: 1, name: 'Благословение Фоли', effect: '+20 к защите, одна копия за забег', joke: 'Гостевой дар', effects: [{ stat: 'defense', add: 20 }] },
  { id: 'titan-axe', art: 'titan-axe', rarity: 'legendary', name: 'Топор последнего слова', effect: '+10 к атаке и +2 к защите', joke: 'После него возражения не принимаются.', effects: [{ stat: 'attack', add: 10 }, { stat: 'defense', add: 2 }] },
  { id: 'archmage-boots', art: 'archmage-boots', rarity: 'legendary', name: 'Сапоги архискорохода', effect: '+0,35 атаки/сек и +5 к атаке', joke: 'Сначала ударил. Потом поздоровался.', effects: [{ stat: 'speed', add: 0.35 }, { stat: 'attack', add: 5 }] },
  { id: 'second-heart', art: 'second-heart', rarity: 'legendary', name: 'Сердце упрямого титана', effect: '+60 к максимуму HP; лечение 30% нового максимума, минимум 60', joke: 'Умирать? У меня ещё дела.', effects: [{ stat: 'maxHp', add: 60 }, { stat: 'hp', add: 60, maxHpRate: 0.3 }] },
  { id: 'counts-gift', art: 'counts-gift', rarity: 'legendary', maxCopies: 6, name: 'Подарок Графа', effect: 'Вампиризм 10%; повторы +3 п.п., максимум 25%', joke: 'Граф просил вернуть чистым.', effects: [{ stat: 'lifeStealRate', firstAdd: 0.1, add: 0.03, max: 0.25 }] },
  { id: 'paladin-shield', art: 'paladin-shield', rarity: 'legendary', name: 'Щит Паладина', effect: 'Первая копия: +15% защиты, затем +4; повторы: +3 к защите', joke: 'Светлая сторона. Тяжёлый аргумент.', effects: [{ stat: 'defense', firstMultiply: 1.15, multiply: 1 }, { stat: 'defense', firstAdd: 4, add: 3 }] },
  { id: 'strange-device', art: 'strange-device', rarity: 'legendary', unique: true, name: 'Странный предмет', effect: 'Мультикаст: первое попадание 100%, второе 50% урона', joke: 'Экран разбит. Реальность — тоже.', effects: [{ stat: 'hitsPerAttack', set: 2 }, { stat: 'secondHitScale', set: 0.5 }] },
  { id: 'pretenders-relic', art: 'pretenders-relic', rarity: 'legendary', name: 'Реликвия Самозвана', effect: 'Первая копия: +20% урона; повторы: +5% текущего урона', joke: 'Власть кулака подтверждена печатью.', effects: [{ stat: 'damageMultiplier', firstMultiply: 1.2, multiply: 1.05 }] },
  { id: 'vidocq-mask', art: 'vidocq-mask', rarity: 'legendary', unique: true, name: 'Видок', effect: 'Каждый пятый удар противника не наносит урон', joke: 'В зеркале сегодня кто-то другой.', effects: [{ stat: 'evadeEvery', set: 5 }] },
  { id: 'cat-in-bag', art: 'cat-in-bag', rarity: 'legendary', name: 'Кот в мешке', effect: 'Неизвестный эффект', joke: 'Не развязывать. Он всё контролирует.', effects: [] },
  { id: 'hungry-axe', art: 'hungry-axe', rarity: 'cursed', name: 'Голодный топор', effect: '+14 к атаке', cost: 'Получаемый урон ×1,2 до конца забега', joke: 'Любит кровь. Твою тоже.', effects: [{ stat: 'attack', add: 14 }, { curse: true, stat: 'damageTakenMultiplier', multiply: 1.2 }] },
  { id: 'debtor-boots', art: 'debtor-boots', rarity: 'cursed', name: 'Сапоги взаймы у смерти', effect: '+0,5 атаки в секунду', cost: '−15% максимума HP до конца забега', joke: 'Быстрые ноги. Мелкий шрифт.', effects: [{ stat: 'speed', add: 0.5 }, { curse: true, stat: 'maxHp', multiply: 0.85, round: true }] },
  { id: 'coward-armor', art: 'coward-armor', rarity: 'cursed', name: 'Доспех трусливого демона', effect: '+8 к защите', cost: '−15% текущей атаки до конца забега', joke: 'Не больно. Но как-то неубедительно.', effects: [{ stat: 'defense', add: 8 }, { curse: true, stat: 'attack', multiply: 0.85 }] },
];
REWARDS.push(...builds);
SPECIAL_REWARDS.push(...finishers,...buildCurses);
export const ALL_REWARDS = [...REWARDS, ...SPECIAL_REWARDS];
export const REWARD_BY_ID = Object.fromEntries(ALL_REWARDS.map(reward => [reward.id, reward]));

export const FLOORS = [
  { name: 'Магическая лаборатория', frame: 0, texture: 'arena-laboratory' },
  { name: 'Тронный зал лжекороля', frame: 1, texture: 'arena-throne' },
  { name: 'Грибные катакомбы', frame: 2, texture: 'arena-catacombs' },
  { name: 'Земли Мияд-Заки', frame: 3, texture: 'arena-miyad-zaki' },
  { name: 'Черная бездна', frame: 4, texture: 'arena-black-abyss' },
  { name: 'Грибная оранжерея', frame: 7, texture: 'arena-mushroom-greenhouse', battleWidth: 372 },
  { name: 'Часовая кишка', frame: 8, texture: 'arena-clockwork', battleWidth: 410 },
  { name: 'Затопленный архив', frame: 9, texture: 'arena-flooded-archive', battleWidth: 372 },
];
export const ALL_FLOORS = [
  ...FLOORS,
  { name: 'Чертог переизданий', frame: 5, texture: 'arena-todd' },
  { name: 'Лаборатория запретного патча', frame: 6, texture: 'arena-keeper' },
];
export const BALANCE = { maxArmorReduction: 0.85, milestoneLegendaryChance: 0.25, hpGrowth: 0.17, attackGrowth: 0.12, defenseEvery: 4, bossHpMultiplier: 1.2, bossAttackMultiplier: 1.05 };
