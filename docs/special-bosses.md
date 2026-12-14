# Тодд Говардович и Хранитель запретного патча

Локальная ветка feature/todd-patch-keeper. Базовый коммит игры 5f40305. Версия не менялась. Слияния и публикации нет.

## Как проверить

В каталоге игры выполнить npm run dev -- --port 5187. Открыть одну из ссылок и нажать «К бою!». Для обычного запуска убрать параметры. В тестовом режиме герой получает 12 000 HP, 95 атаки, 0 защиты и 1,5 атаки/с, чтобы увидеть смену фаз. В публичной сборке этот режим отсутствует.

- [Тодд, защита → урон → лечение](http://127.0.0.1:5187/?special=80&seed=1)
- [Тодд, защита → урон → скорость](http://127.0.0.1:5187/?special=80&seed=2)
- [Хранитель, полный цикл](http://127.0.0.1:5187/?special=90&seed=1)
- Добавить &hero=mage, &hero=archer или &hero=succubus для смены героя. Состояние в консоли доступно через specialTest.modifiers, specialTest.enemy, specialTest.combatHero, specialTest.healingMultiplier и specialTest.time. Сравнить скорость до и после пятой секунды, урон после десятой, выпить фласку после пятнадцатой. Проверить паузу, ускорение и возврат из свёрнутого окна.

## Параметры

| Босс | Этаж | Базовые HP / атака / защита / скорость | Итоговые |
|---|---:|---|---|
| Тодд Говардович | 80 | 114,64 / 10,2095 / 3,06 / (0,8 ÷ 1,302) | 2400 / 145 / 24 / 0,80 |
| Хранитель запретного патча | 90 | 134,1 / 10,9796 / 3,36 / (0,9 ÷ 1,344) | 3200 / 180 / 28 / 0,90 |

Для итоговых чисел применены штатные коэффициенты этажа и босса. Особые встречи замещают только два повторения обычной ротации. Ни один предмет, герой или прежний противник не изменён. Свиток пропускает бой без лечения, победа даёт обычный выбор и восстановление 25% максимального HP в рамках прежних правил. Уникальные предметы не добавлялись. Для будущих наград подходят requiresBoss и defeatedBosses.

**Оно просто работает.** На 75, 50 и 25% HP Тодд выбирает без повторов из +15% урона, +15% скорости, +20% защиты и разового лечения на 240 HP. Все пересечённые пороги учитываются до лечения. Смертельное попадание не даёт усилений. Рост скорости сохраняет прогресс подготовки удара. Оформление использует Тронный зал лжекороля.

**Лютое ребалансиво.** В Магической лаборатории с пятой секунды каждые пять игровых секунд включается ровно один патч. Порядок по кругу — скорость ×0,75, прямой урон ×0,75, лечение ×0,5. Границы фаз обрабатываются до одновременных попаданий. Изменения затрагивают мультикаст, критические попадания, фласку, вампиризм, игрушку и подписку. Эффекты снимаются до послебоевого лечения. Второй шанс начинает бой заново.

Использованы оригиналы без перерисовки и конвертации. Общий загрузчик и тесты используют PNG.

- [Спрайт Тодда](../public/art/boss-todd.png)
- [Спрайт Хранителя](../public/art/boss-patch-keeper.png)

## Баланс

Всего 64 800 отдельных встреч. Для каждого из шести этажей взято 4 героя × 9 приоритетов выбора × 100 начальных значений генератора в каждом из трёх режимов. Полное HP, одна попытка, без ручных фласок, рэроллов и моделирования предыдущих боёв. Для отражения выдана «Зеркальная броня». Приоритет не гарантирует получение нужной карты. Рост HP от предыдущих боёв Леди Лайк не симулировался. Это сравнение сборок, по нему нельзя прогнозировать процент реальных игроков, дошедших до этажа.

| Этаж | Наград на одну меньше номера этажа | Фиксированные 69 наград | Стресс-тест со 130 наградами |
|---|---:|---:|---:|
| 50 | 36,7% | 97,8% | 100,0% |
| 60 | 71,8% | 96,2% | 100,0% |
| 70 | 74,1% | 74,1% | 100,0% |
| 80 | 51,0% | 18,4% | 100,0% |
| 90 | 32,9% | 1,7% | 98,9% |
| 100 | 64,3% | 1,4% | 99,6% |

### Победы при 79 и 89 наградах

| Герой или приоритет | Боёв на босса | Тодд | Хранитель |
|---|---:|---:|---:|
| Борис Бей | 900 | 50,0% | 30,8% |
| Профессор Пыхтин | 900 | 58,0% | 37,0% |
| Астарионэль | 900 | 53,7% | 39,2% |
| Леди Лайк | 900 | 42,2% | 24,4% |
| Скорость | 400 | 21,0% | 8,5% |
| Урон | 400 | 54,5% | 31,8% |
| Критические удары | 400 | 84,0% | 68,0% |
| Вампиризм | 400 | 71,0% | 45,5% |
| Мультикаст | 400 | 72,8% | 47,5% |
| Отражение | 400 | 17,8% | 2,8% |
| Защита | 400 | 23,3% | 4,8% |
| Здоровье | 400 | 24,5% | 5,3% |
| Комбинированная | 400 | 90,0% | 81,8% |
| Все | 3600 | 51,0% | 32,9% |

До первого патча дошли 2234 из 3600 боёв, до третьего всего 13. У Хранителя сильнее всего ощущается базовый урон. Следующий эксперимент — сравнить текущую версию с атакой 150–160 и тем же интервалом патчей. Если цель — показать все три фазы, отдельно проверить более длинный бой с большим запасом HP при меньшем уроне. Не повышать общую сложность до проверки реальных забегов. Сочетание крита, мультикаста и вампиризма остаётся сильным, особенно в стресс-тесте. Изменения баланса по этим рекомендациям не вносились.

Для повторения запустить node scripts/special-balance.mjs без аргумента, затем с 69 и 130.

## Проверки и выпуск

- npm test — 237 из 237. Проверка каталога, npm run build и npm run test:production прошли. В браузере проверены обычный запуск и две имитации Telegram SDK. Реальные устройства не проверялись.
- Запущены 28 прежних браузерных сценариев. Устаревшие предусловия и проверки интерфейса обновлены в отдельной группе изменений. После исправлений пройдены повторные проверки, для new-enemies-check отдельно повторена последняя встреча с Дедом после прохождения остальных. Дополнительный node scripts/modifiers-browser.mjs проверяет обе встречи на 360×640, 390×844 и 1280×800, загрузку рисунков, звуковые события и паузу.
- Анонимная статистика версии схемы 2 сохраняет попытки в enemies[id].attempts. Для Тодда доступны thresholds, buffs, healed, для Хранителя — patches, active, patch_ms. Записываются результат, длительность в мс, характеристики на старте, HP обоих участников. Пропуск имеет результат skip. Отдельных запросов на срабатывания нет. Использовать последний снимок каждого run_id, не складывать повторяющиеся попытки между снимками.
- До будущего выпуска обновить вместе Code.gs и Catalog.gs в Google Apps Script. Старый приёмник не знает новых ID. Проверка выполнена на локальной имитации. Публичный приёмник не менялся.
- Для возврата к прежней игре достаточно переключиться на main. Wiki хранится в одноимённой локальной ветке отдельного репозитория и ссылается на будущие пути изображений на Pages.

## Изменённые файлы

- [CHANGELOG.md](../CHANGELOG.md)
- [README.md](../README.md)
- [docs/special-bosses.md](../docs/special-bosses.md)
- [public/art/boss-patch-keeper.png](../public/art/boss-patch-keeper.png)
- [public/art/boss-todd.png](../public/art/boss-todd.png)
- [scripts/archer-check.mjs](../scripts/archer-check.mjs)
- [scripts/art-check.mjs](../scripts/art-check.mjs)
- [scripts/balance-update-check.mjs](../scripts/balance-update-check.mjs)
- [scripts/battle-speed-check.mjs](../scripts/battle-speed-check.mjs)
- [scripts/boss-check.mjs](../scripts/boss-check.mjs)
- [scripts/bowel-curse-check.mjs](../scripts/bowel-curse-check.mjs)
- [scripts/carousel-check.mjs](../scripts/carousel-check.mjs)
- [scripts/elven-bread-check.mjs](../scripts/elven-bread-check.mjs)
- [scripts/healing-check.mjs](../scripts/healing-check.mjs)
- [scripts/inventory-check.mjs](../scripts/inventory-check.mjs)
- [scripts/laser-designator-check.mjs](../scripts/laser-designator-check.mjs)
- [scripts/legendary-effects-check.mjs](../scripts/legendary-effects-check.mjs)
- [scripts/modifiers-browser.mjs](../scripts/modifiers-browser.mjs)
- [scripts/multiclass-check.mjs](../scripts/multiclass-check.mjs)
- [scripts/mythic-scroll-check.mjs](../scripts/mythic-scroll-check.mjs)
- [scripts/new-enemies-check.mjs](../scripts/new-enemies-check.mjs)
- [scripts/new-locations-check.mjs](../scripts/new-locations-check.mjs)
- [scripts/offensive-shield-check.mjs](../scripts/offensive-shield-check.mjs)
- [scripts/render-quality-check.mjs](../scripts/render-quality-check.mjs)
- [scripts/second-chance-check.mjs](../scripts/second-chance-check.mjs)
- [scripts/smoke.mjs](../scripts/smoke.mjs)
- [scripts/special-balance.mjs](../scripts/special-balance.mjs)
- [scripts/special-rewards-check.mjs](../scripts/special-rewards-check.mjs)
- [src/arena.js](../src/arena.js)
- [src/audio.js](../src/audio.js)
- [src/boss-modifiers.js](../src/boss-modifiers.js)
- [src/boss-ui.js](../src/boss-ui.js)
- [src/boss.css](../src/boss.css)
- [src/data.js](../src/data.js)
- [src/game.js](../src/game.js)
- [src/main.js](../src/main.js)
- [src/portraits.js](../src/portraits.js)
- [src/telemetry/index.js](../src/telemetry/index.js)
- [telemetry/apps-script/Catalog.gs](../telemetry/apps-script/Catalog.gs)
- [telemetry/apps-script/Code.gs](../telemetry/apps-script/Code.gs)
- [tests/baby-wolf.test.js](../tests/baby-wolf.test.js)
- [tests/bosses.test.js](../tests/bosses.test.js)
- [tests/modifiers.test.js](../tests/modifiers.test.js)
- [tests/telemetry-receiver.test.js](../tests/telemetry-receiver.test.js)

В отдельном репозитории Wiki изменены Home.md, Боссы.md и Механики.md.
