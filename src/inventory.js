import {pathSummary} from './specializations.js';
import { hasContract } from './sets.js';
import { trialItem } from './trials.js';
import {synergyPanel} from './synergies.js';
import {activeRecipes} from './sets-ui.js';
import {evolutionDetails} from './evolutions.js';
import { HEROES, REWARD_BY_ID } from './data.js';
import { rewardEffects } from './healing.js';
import { armorDamageBonus, rewardCopyLimit } from './game.js';
import { itemTag, elementPanel } from './elements-ui.js';
import { consumablesInventory } from './consumables-ui.js';

export function inventoryStacks(items, trial) {
  const stacks = new Map();
  for (const id of items) stacks.set(id, (stacks.get(id) ?? 0) + 1);
  return [...stacks].map(([id, count]) => ({ item: trialItem(REWARD_BY_ID[id],trial), count }));
}

const number = value => Number(value.toFixed(2)).toLocaleString('ru');
const labels = { attack: 'Атака', defense: 'Защита', maxHp: 'Максимум HP', speed: 'Атак/сек', damageMultiplier: 'Наносимый урон', damageTakenMultiplier: 'Получаемый урон' };

export function stackDescription(item, count, healed, innateLifeSteal = 0, waived = false) {
  if (item.build) return [item.effect];
  if (item.skipFloor) return [`Использовано свитков: ${count}. Пропущено этажей без боя: ${count}. Награды за них получены обычным выбором.`];
  if (item.boosts) return [item.effect, 'Цена: '+item.cost];
  if (item.id === 'cat-in-bag') return ['Неизвестный эффект'];
  if (item.id === 'safety-textbook' || item.id === 'favorite-toy') return [item.effect];
  if (item.id === 'bowel-curse') return ['В начале каждого боя, включая боссов, противник получает порчу: его урон −25%. Действует до конца забега; не складывается.'];
  if (item.id === 'offensive-shield') return ['К урону каждого удара прибавляется 50% текущей защиты. Бонус пересчитывается при изменении брони; не расходует её и не складывается повторно. Учитывает защиту врага и усиления урона.'];
  if (item.id === 'laser-designator') return ['Каждый третий удар наносит ×3 обычного урона после защиты врага и усилений, до поглощения щитом. Попадания мультикаста считаются отдельно; уклонение врага расходует удар. Счётчик начинается заново на каждом этаже и после второго шанса.'];
  if (item.id === 'paladin-shield') return [`Первая копия: +15% текущей защиты, затем +4; повторы: +3 к защите. Применено ${count} раз.`];
  return rewardEffects(item).map(effect => {
    if (effect.stat === 'lifeStealRate') return `Вампиризм: ${number(Math.min(effect.max, innateLifeSteal + (innateLifeSteal ? effect.add : effect.firstAdd) + effect.add * (count - 1)) * 100)}%`;
    if (effect.stat === 'secondHitScale') return '';
    if (effect.stat === 'hitsPerAttack' || effect.stat === 'evadeEvery') return item.effect;
    if (effect.stat === 'hp' && effect.fullHeal) return `Каждая копия полностью восстанавливает HP при получении.${healed !== undefined ? ` Всего восстановлено: ${number(healed)} HP.` : ''}`;
    if (effect.stat === 'hp' && effect.maxHpRate) return `Лечение каждой копии при получении: ${number(effect.maxHpRate * 100)}% ${item.id === 'second-heart' ? 'нового ' : ''}максимума HP${effect.add ? `, минимум ${effect.add}` : ''}.${healed !== undefined ? ` Всего восстановлено: ${number(healed)} HP.` : ''}`;
    if (effect.stat === 'hp') return `Лечение при получении: до ${number((effect.add ?? 0) * count)} HP суммарно`;
    if (effect.curse && waived) {
      return count === 1 ? 'Штраф снят комплектом.' : 'Первая копия без штрафа. За каждую из остальных (' + (count - 1) + ') действует штраф «' + item.cost + '».';
    }
    if (effect.multiply !== undefined) return `${labels[effect.stat]}: ×${number((effect.firstMultiply ?? effect.multiply) * effect.multiply ** (count - 1))}${effect.round ? ' (с округлением при каждой копии)' : ''}`;
    return `${labels[effect.stat]}: +${number(effect.add * count)}`;
  });
}

export function inventoryMarkup(items, itemIcon, itemHealing = {}, heroId, trial) {
  const waived = hasContract(items);
  return inventoryStacks(items,trial).map(({ item, count }) => `<article class="inventory-entry inventory-${item.rarity ?? item.tier ?? 'common'}" data-item="${item.id}"><span class="inventory-entry-icon">${itemIcon(item.id)}</span><div class="inventory-entry-copy"><h3>${item.name}${itemTag(item.id)}</h3><span class="inventory-entry-count">КОПИЙ: ${count}${rewardCopyLimit(item, heroId) ? ` / ${rewardCopyLimit(item, heroId)}` : ''}</span>${evolutionDetails(item.id,count)}<ul>${stackDescription(item, count, itemHealing[item.id], HEROES[heroId]?.baseLifeSteal ?? 0, waived).filter(Boolean).map(line => `<li>${line}</li>`).join('')}</ul></div></article>`).join('') || '<p class="empty-inventory">Награды появятся после первой победы</p>';
}

export function inventoryScreen(run, itemIcon, known) {
  const hero = run.combatHero ?? run.hero;
  const curseStats = hero.enemyDamageMultiplier < 1 ? [['Урон врага под порчей', `×${number(hero.enemyDamageMultiplier)}`]] : [];
  if (run.items.includes('safety-textbook')) curseStats.push(['Мультикласс', REWARD_BY_ID[run.items.find(id=>REWARD_BY_ID[id]?.heroes && !REWARD_BY_ID[id].heroes.includes(run.heroId))]?.name ?? 'Можно выбрать один чужой предмет']);
  if(run.items.includes('favorite-toy')) curseStats.push(['Любимая игрушка',run.toyReadyFloor>run.floor?'До готовности: '+(run.toyReadyFloor-run.floor)+' эт.':'Готова']);
  if (hero.armorDamageRate) curseStats.push(['Урон от Наступательного щита', `+${number(armorDamageBonus(hero))} за удар`]);
  if (hero.criticalEvery) curseStats.push(['Критический удар', `Каждый ${hero.criticalEvery}-й · ×${hero.criticalMultiplier}`]);
  if (hero.overhealToMaxHp) curseStats.push(['Жажда внимания: прирост максимума HP', `+${number(run.lifeStealGrowth)}`]);
  const stats = [...curseStats, ['Здоровье', `${hero.hp} / ${hero.maxHp}`], ['Атака', number(hero.attack)], ['Защита', number(hero.defense)], ['Атак/сек', number(hero.speed)], ['Наносимый урон', `×${number(hero.damageMultiplier)}`], ['Получаемый урон', `×${number(hero.damageTakenMultiplier)}`], ['Вампиризм', run.lifeStealBlocked ? `Отключён в этом бою (обычно ${number(hero.lifeStealRate * 100)}%)` : `${number(hero.lifeStealRate * 100)}%`], ['Попаданий за атаку', hero.hitsPerAttack], ['Отмена входящего удара', hero.evadeEvery ? `Каждый ${hero.evadeEvery}-й` : 'Нет']];
  return `<div class="inventory-overlay"><section class="inventory-panel" role="dialog" aria-modal="true" aria-labelledby="inventory-title"><header class="inventory-header"><div><h2 id="inventory-title">Моя сборка</h2><p>Бой приостановлен · ${run.items.length} улучшений</p></div><button class="square" data-action="close-inventory" aria-label="Закрыть сборку">×</button></header><div class="inventory-scroll">${run.trial ? `<h3 class="inventory-section-title">${run.trial.name}</h3><p class="inventory-help">${run.trial.boon} · ${run.trial.cost}</p>` : ""}${run.loanDebt ? `<p>МФО · осталось отдать наград: ${run.loanDebt}</p>` : ""}${run.banned.size ? `<p>Алтарь · исключено: ${[...run.banned].map(id=>REWARD_BY_ID[id].name).join(", ")}</p>` : ""}${pathSummary(run)}${synergyPanel(run.items)}${activeRecipes(run,itemIcon,known)}${elementPanel(run)}<h3 class="inventory-section-title">ТЕКУЩИЕ ХАРАКТЕРИСТИКИ</h3><dl class="inventory-stats">${stats.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl><p class="inventory-help">Броня поглощает не больше 85% силы удара. Порча и другие множители снижения урона применяются после брони.</p><h3 class="inventory-section-title"><img width="26" style="vertical-align:middle" src="./art/passive-${run.heroId}.png" alt=""> ${HEROES[run.heroId].passiveName}</h3><p class="inventory-help">${HEROES[run.heroId].passiveDescription}</p>${consumablesInventory(run, itemIcon)}<h3 class="inventory-section-title">ПРЕДМЕТЫ И БОНУСЫ</h3><p class="inventory-help">Показаны все копии каждого предмета. Лечение применяется при получении; процентные бонусы — к характеристике на тот момент.</p><div class="inventory-list">${inventoryMarkup(run.items.filter(id => !REWARD_BY_ID[id]?.consumable), itemIcon, run.itemHealing, run.heroId, run.trial)}</div></div><footer class="inventory-footer"><button class="secondary" data-action="close-inventory">ВЕРНУТЬСЯ В БОЙ</button></footer></section></div>`;
}

export function inventoryDetails(items, id, itemIcon, itemHealing = {}, heroId, trial) {
  const stack = inventoryStacks(items,trial).find(stack => stack.item.id === id);
  if (!stack) return '';
  const { item, count } = stack;
  const waived = hasContract(items);
  return `<div class="inventory-overlay"><section class="inventory-details" role="dialog" aria-modal="true" aria-labelledby="inventory-name"><span class="detail-icon inventory-${item.rarity ?? item.tier ?? 'common'}">${itemIcon(id)}</span><h2 id="inventory-name">${item.name}</h2><p class="inventory-copies">КОПИЙ: ${count}${rewardCopyLimit(item, heroId) ? ` / ${rewardCopyLimit(item, heroId)}` : ''}</p>${evolutionDetails(item.id,count)}<ul>${stackDescription(item, count, itemHealing[id], HEROES[heroId]?.baseLifeSteal ?? 0, waived).filter(Boolean).map(line => `<li>${line}</li>`).join('')}</ul><p class="inventory-note">${rewardEffects(item).some(effect => effect.stat === 'hp') ? 'Лечение применяется один раз при получении и ограничено недостающим здоровьем.' : item.id === 'paladin-shield' ? 'Процентный бонус действует только на первую копию; повторы дают плоскую защиту.' : 'Суммарный эффект всех копий этого предмета.'}${item.effects?.some(effect => effect.multiply !== undefined) ? ' Проценты применяются последовательно к характеристике на момент получения.' : ''}</p><button class="secondary" data-action="close-item">ПОНЯТНО</button></section></div>`;
}
