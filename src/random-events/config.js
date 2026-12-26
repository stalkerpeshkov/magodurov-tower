export const DEAL_IDS = ['forge','market','altar','loan','donor','pharmacy','copier'];
// Internal configuration. Do not copy weights, eligibility or outcome lists into player-facing documentation.
export const SLOT_ID = 'goblin_slot_machine';
export const SLOT = {id:SLOT_ID,name:'Гоблинский лохотрон',description:'Подозрительный магический автомат. Бесплатно. Последствия прилагаются.',art:'goblin-slot-machine',minFloor:10,chance:0.05,interval:15,durationMs:4000};
export const SLOGANS = [
 'Испытай удачу! Предыдущие посетители не жаловались','Удача любит смелых. Мы тоже','Сертифицировано гильдией мошенников','Каждый выигрыш — случайность. Каждое проклятие — закономерность','Отзывы исключительно положительные. Остальные удалены','Испытано на героях. Некоторые выжили','Бесплатный сыр теперь и в автомате!','Проклятия входят в стоимость обслуживания','Одобрено тремя из четырёх некромантов','Дёрни рычаг. Что может пойти не так?','Гарантия заканчивается в момент использования',
].map((text,i)=>({id:'slot-slogan-'+(i+1),text}));
export const CATEGORIES = [
 {id:'minor_curse',weight:50,label:'Малое проклятие',symbols:['skull','scroll','potion'],reaction:'Спасибо за участие!'},
 {id:'major_curse',weight:25,label:'Сильное проклятие',symbols:['skull','skull','scroll'],reaction:'Это предусмотрено договором.'},
 {id:'special_curse',weight:5,label:'Особое проклятие',symbols:['skull','skull','skull'],reaction:'Возврат средств невозможен.'},
 {id:'blessing',weight:10,label:'Благословение',symbols:['heart','crystal','heart'],reaction:'Какая досадная случайность…'},
 {id:'major_blessing',weight:7,label:'Сильное благословение',symbols:['crystal','crystal','crown'],reaction:'Подозрительная активность обнаружена.'},
 {id:'jackpot',weight:3,label:'Джекпот',symbols:['crown','crown','crown'],reaction:'Гоблин уволен. Автомат отправлен на проверку.'},
];
const effect=(id,name,category,description,unit,amount,params={},icon='scroll')=>({id,name,category,description,duration:{unit,amount},params,icon,source:SLOT_ID});
export const EFFECTS = [
 effect('magic_hangover','Магическое похмелье','minor_curse','Скорость атаки −20%.','battles',3,{speed:0.8},'potion'),
 effect('rusty_blade','Ржавый клинок','minor_curse','Наносимый урон −15%.','battles',3,{outgoing:0.85}),
 effect('leaky_armor','Дырявые доспехи','minor_curse','Получаемый урон +15%.','battles',3,{incoming:1.15}),
 effect('wisdom_leak','Утечка мудрости','minor_curse','Критический урон −20%.','battles',3,{critical:0.8},'crystal'),
 effect('expired_potion','Просроченное зелье','minor_curse','Эффективность лечения −30%.','battles',3,{healing:0.7},'potion'),
 effect('bad_monday','Неудачный понедельник','minor_curse','Противник гарантированно атакует первым.','battles',3,{initiative:'enemy'},'skull'),
 effect('dry_law','Сухой закон','major_curse','Вампиризм отключён.','battles',3,{noLeech:true},'potion'),
 effect('karmic_boomerang','Кармический бумеранг','major_curse','Возврат 15% фактически нанесённого прямого урона. Возврат не запускает вампиризм или отражения.','battles',5,{boomerang:0.15}),
 effect('hasty_curse','Проклятие торопыги','major_curse','Каждая четвёртая запланированная атака героя пропускается целиком.','battles',5,{skipEvery:4}),
 effect('crystal_armor','Хрустальные доспехи','major_curse','Получаемый урон +30%.','battles',5,{incoming:1.3},'crystal'),
 effect('magic_amnesia','Магическая амнезия','major_curse','Наносимый урон −30%.','battles',5,{outgoing:0.7}),
 effect('random_hates_you','Рандом тебя ненавидит','major_curse','Рэроллы недоступны на следующих трёх обычных экранах наград. Награды за босса не расходуют длительность.','rewards',3,{rerollLock:true},'skull'),
 effect('goblin_commission','Гоблинская комиссия','special_curse','Потеря половины текущего HP. На экране события останется минимум 1 HP.','instant',1,{commission:0.5}),
 effect('magic_debt','Магическая задолженность','special_curse','Следующие три обычные награды пропускаются. Награды за боссов сохраняются.','rewards',3,{debt:true}),
 effect('consequences_contract','Договор с последствиями','special_curse','Максимальное HP −25%. Снятие проклятия не восстанавливает потерянное текущее HP.','battles',5,{maxHp:0.75},'skull'),
 effect('heroism_tax','Налог на героизм','special_curse','Наносимый урон −25%, скорость атаки −25%.','battles',5,{outgoing:0.75,speed:0.75}),
 effect('living_slime','Живительная жижа','blessing','Восстанавливает 50% максимального HP.','instant',1,{heal:0.5},'heart'),
 effect('random_mercy','Милость рандома','blessing','Даёт три бесплатных рэролла. Запас бонусных рэроллов — не более трёх; используются раньше обычных.','uses',3,{rerolls:true},'crystal'),
 effect('grandpa_doping','Дедовский допинг','blessing','Наносимый урон +25%.','battles',5,{outgoing:1.25},'potion'),
 effect('concrete_pants','Железобетонные портки','blessing','Получаемый урон −25%.','battles',5,{incoming:0.75},'crystal'),
 effect('third_eye','Третий глаз','blessing','Герой гарантированно атакует первым. При конфликте с проклятием инициативы первым атакует противник.','battles',5,{initiative:'hero'},'crystal'),
 effect('fortune_smile','Улыбка фортуны','blessing','Следующая фактически получаемая обычная награда содержит только редкие или легендарные предметы.','condition',1,{fortune:true},'crown'),
 effect('subscription_necromancy','Некромантия по подписке','major_blessing','Один раз переживает смертельное попадание и восстанавливает 20% максимального HP. Обычный второй шанс не расходуется.','uses',1,{deathSave:0.2},'skull'),
 effect('heroic_belly','Богатырское пузо','major_blessing','Максимальное HP +15% до конца забега, без автоматического лечения. Повторы не усиливают эффект.','run',1,{maxHp:1.15},'heart'),
 effect('archmage_liver','Печень архимага','major_blessing','Полностью восстанавливает HP.','instant',1,{fullHeal:true},'potion'),
 effect('mirror_armor','Зеркальная броня','major_blessing','Отражает 25% фактически полученного прямого урона. Отражение не запускает вампиризм и другие отражения.','battles',5,{reflection:0.25},'crystal'),
 effect('goblin_generosity','Гоблинская щедрость','major_blessing','Выдаёт случайный доступный редкий предмет.','instant',1,{item:true},'crown'),
];
export const EFFECT_BY_ID = Object.fromEntries(EFFECTS.map(e=>[e.id,e]));
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map(c=>[c.id,c]));
export const FALLBACK = {minor_curse:'rusty_blade',major_curse:'magic_amnesia',special_curse:'goblin_commission',blessing:'living_slime',major_blessing:'archmage_liver'};
