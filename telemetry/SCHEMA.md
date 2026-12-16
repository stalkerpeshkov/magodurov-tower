# Контракт v1 и анализ

## События

| type | Момент | Дедупликация |
| --- | --- | --- |
| run_started | Новый забег, до первого этажа | UUID + тип |
| boss_defeated | Босс действительно убит, после послебоевого лечения | UUID + тип + cleared |
| run_checkpoint | cleared кратен 10, включая пропуски по правилам игрового счётчика | UUID + тип + cleared |
| run_finished | Окончательная смерть, отказ от второго шанса, добровольное завершение, выход в меню/перезапуск; восстановленная незавершённая сессия | UUID + тип |

`event_id` — строка `run_id:type:cleared` для checkpoint/босса; для старта/финиша последнее поле пустое. UUID — случайный v4 для каждого нового забега, не ID игрока. `seq` монотонно увеличивается внутри забега, чтобы выбрать последний снимок независимо от порядка доставки. Все показатели накопительные, а не дельты.

## Поля снимка

| Поле | Смысл |
| --- | --- |
| schema_version | Версия контракта, сейчас 1 |
| game_version | Версия из package.json, сейчас 0.1.3; история 0.1.2 сохраняется |
| started_at / occurred_at | UTC ISO 8601 с миллисекундами; часы устройства, не доверенный серверный таймер |
| received_at | Добавляется сервером в Events; время получения, а не время игры |
| duration_ms | Время от старта до снимка, включая выбор наград, паузы и ожидания |
| active_ms | Принятое движком время активных кадров до множителя скорости; кадр ограничен 0,1 с |
| simulation_ms | Те же кадры с множителем ×1/×1,5/×2; последний кадр может немного заходить за момент последнего удара |
| hero_id | barbarian / mage / archer / succubus |
| cleared / floor / state | Число завершённых этажей, текущий этаж, состояние модели |
| enemy_id / location_id | Стабильный ID текущего противника/текстуры локации; null до первого этажа |
| hero | Только числовые параметры из allowlist и overhealToMaxHp: HP, maxHp, атака, защита, скорость, множители, вампиризм, крит, мультикаст, уклонение, коэффициент бонуса брони |
| equipment | Стартовые стабильные ID; эффекты уже включены в стартовые stats |
| items | ID → количество выбранных наград. Фласки здесь — история находок, не оставшийся запас |
| consumables / consumables_used | ID → текущий запас / фактические применения. Стартовая фласка не является найденным улучшением |
| counters | Накопительные счётчики ниже |
| enemies | ID врага → накопительные показатели встреч с этим типом |
| finish_reason | null вне финиша; death, declined_revive, retreat, menu_exit, restarted, abandoned |

Стартовый снимок имеет `floor=0`, `cleared=0`, `state=ready`. Финиш может сохранить состояние, в котором игрок вышел; признак завершения — тип события, а не `state`.

`abandoned` создаётся при следующем запуске по последнему местному снимку. Время не растягивается на всё отсутствие игрока. Не следует считать abandoned смертью. Если игрок не возвращается или запретил localStorage, итог может остаться неполным. Период местного сохранения во время активного боя — до 10 секунд; также сохраняется при событиях и уходе приложения в фон.

## Счётчики

- `damage_dealt`, `damage_taken` — фактически снятый HP обеих сторон.
- `shield_absorbed` — урон героя, поглощённый щитом врага; не включён в damage_dealt.
- `healing` = `life_steal_healing + reward_healing + flask_healing + boss_healing`.
- `max_hp_growth` — только избыточный вампиризм Леди Лайк; не входит в healing.
- `revive_healing` и `revives` — восстановление HP вторым шансом, отдельно от лечения.
- `hero_attacks`, `enemy_attacks` — начатые циклы атаки (`comboIndex=1`), включая полностью отменённые.
- `hero_hits`, `enemy_hits` — все попытки попадания, включая уклонения. Комбо/двойной удар дают два попадания, но один цикл атаки.
- `hero_dodges`, `enemy_dodges` — отменённые попадания соответственно по герою и по врагу.
- `rerolls`, `boss_skips`, `floors_skipped` — успешные рэроллы, пропущенные боссы, все пропущенные этажи.
- `enemies[id].encounters` — начатые попытки боя, включая повтор после воскрешения. `defeated` — убийства, `skipped` — пропуски. `damage_dealt/taken` здесь указаны **с точки зрения врага**; `hero_hits/enemy_hits` сохраняют названия сторон.

## Структура таблицы

`setupTelemetry()` автоматически создаёт листы и заголовки:

1. `Events` — одна строка на подтверждённый уникальный event_id. Отдельные колонки для основных полей и каждого counters; карты записываются как JSON, последний `snapshot_json` содержит весь проверенный снимок.
2. `Runs` — те же колонки, но только одна строка с максимальным seq на run_id.
3. `Summary` — версия, герой, число забегов, finished/incomplete, средний/максимальный этаж завершённых забегов, суммы урона и лечения завершённых забегов.
4. `Catalog` — категории и стабильные ID, включая starter-экипировку.

Точные заголовки задаёт `headers_()` в Code.gs. Порядок колонок Events вручную не менять.

## Как анализировать без двойного счёта

Для итогов брать **Runs**, не суммировать все строки Events. Каждый забег даёт одну строку независимо от количества checkpoint и убийств боссов. Для итога смерти отдельно фильтровать finish_reason; в Summary «завершённые» включают добровольный выход и abandoned.

Для динамики: сгруппировать Events по run_id, отсортировать по seq, вычесть предыдущий накопительный снимок из следующего. На одном десятом этаже boss_defeated и run_checkpoint могут иметь одинаковые суммы — их разность равна нулю. Для предметов сравнивать количество копий аналогичным способом. Для прохождения конкретного босса считать строки boss_defeated, а не суммировать содержащийся в них весь накопительный damage_dealt.

Не смешивать версии игры. Отдельно показывать незавершённые сессии; они не равны поражениям. Нельзя считать частоту предмета в финальных сборках его шансом выпадения: предметы зависят от достигнутого этажа, выбора игрока и выживания. Текущая схема фиксирует выбранную сборку, но не каждое показанное предложение награды.

Для примера: checkpoint 10 содержит 900 урона, checkpoint 20 — 2200, финиш — 2500. Итог забега = **2500**, а не 5600. Приращения = 900, 1300, 300.

## Границы контракта

До 24 КиБ UTF-8 на событие. Получатель допускает только известные поля, ID и версии; числа конечные и ограничены, игровые счётчики — целые ≥0. Не более 1 000 000 этажей, 7 суток длительности снимка и 14 суток времени симуляции. Это технические границы приёма данных, а не игровые ограничения или изменения баланса.

При добавлении контента выполнить `node scripts/telemetry-catalog.mjs`; существующие ID и разрешённые версии сохраняются. Сначала обновить приёмник, затем клиент. При изменении структуры полей/значения показателей нужна новая schema_version и миграция, а не незаметное переиспользование ID. Старые разрешённые версии не удалять, пока могут приходить их очереди.

## Локальное дополнение схемы 2

В enemies["boss-vice-city-duo"].attempts хранятся до двух попыток со вторым шансом. Поля floor, start, duration_ms (игровое время), wanted (максимум 0–5), result (win, loss, skip или retreat), hero_hp, boss_hp фиксируются до лечения за победу. При пропуске нулевое HP босса не означает победу. Идентификатор забега, версия, герой и items.sixth_star уже входят в снимок.

У противника в last_star сохраняются floor и bonus (процент 0–30 с шагом 5) последнего завершённого боя с предметом против этого ID. При повторной встрече запись заменяется. Между контрольными точками часть повторных боёв неразличима. Снимки не суммировать. Отдельных запросов за звезду нет. До выпуска обновить Code.gs и Catalog.gs вместе.

## 0.5.0: run modes (schema 2)

Deploy Code.gs and Catalog.gs together and run setupTelemetry() before enabling the 0.5.0 client.
Events retains the existing columns. The JSON snapshot for every 0.5.0 or 0.5.1 event has run_mode
(normal or cheat), cheat_code_active (boolean), cheat_code_id (internal ID), cheat_code_rarity
(rank 0–4), and cheat_code_source (found or entered). The last three are null for normal runs.
The existing run_started snapshot includes initial hero stats and items after all starter choices;
run_finished includes final floor, duration, counters and reason. A consumed activation with
continuous consent adds secret_code_activated at start. No input strings or failed guesses are sent.
Normal runs may emit secret_code_discovered with discovery {id, rank, floor, fresh} after a
qualifying boss victory. The discovery floor is the boss floor, even if the reward skipped a floor.

Runs and Summary project normal and historical runs only. CheatRuns and CheatSummary use the
same columns for cheat runs only. For any custom query over Events, filter by snapshot run_mode
(missing on historical records means normal). As before, client snapshots are not proof of fair play.
