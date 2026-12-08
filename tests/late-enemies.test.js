import test from 'node:test';
import assert from 'node:assert/strict';
import {ENEMIES,enemiesForFloor,bossForFloor} from '../src/data.js';
import {Run,damage} from '../src/game.js';
import {flaskState} from '../src/consumables-ui.js';
import {createTelemetry} from '../src/telemetry/index.js';
import {enemyDetails} from '../src/enemy-details.js';

const fresh = ENEMIES.filter(x=>x.ability);
function fight(id, hero='barbarian') {
  const t=ENEMIES.find(x=>x.id===id),floor=t.minFloor,pool=enemiesForFloor(floor);
  const total=pool.reduce((a,x)=>a+(x.weight??1),0);
  const offset=pool.slice(0,pool.indexOf(t)).reduce((a,x)=>a+(x.weight??1),0);
  const r=new Run(hero,()=> (offset+(t.weight??1)/2)/total);
  r.cleared=floor-1;r.startFloor();assert.equal(r.enemyId,id);return r;
}
function training(r) {
  r.enemy.hp=r.enemy.maxHp=100000;r.enemy.attack=20;r.enemy.defense=0;r.enemy.damageMultiplier=1;
  r.hero.hp=r.hero.maxHp=10000;r.hero.attack=100;r.hero.defense=0;
  return r;
}
test('Семь новых врагов открываются строго с 31/51/71, боссов не заменяют',()=>{
  assert.equal(fresh.length,7);assert.equal(ENEMIES.length,19);
  for(const e of fresh){assert.ok(!enemiesForFloor(e.minFloor-1).includes(e));assert.ok(enemiesForFloor(e.minFloor).includes(e));}
  assert.equal(enemiesForFloor(30).length,12);assert.equal(enemiesForFloor(31).length,15);
  assert.equal(enemiesForFloor(51).length,17);assert.equal(enemiesForFloor(71).length,19);
  for(const floor of [30,40,50,60,70,100,650]){const r=new Run('mage');r.cleared=floor-1;r.startFloor();assert.equal(r.enemyId,bossForFloor(floor).id);}
});
test('С 31-го редкие враги не идут подряд; второй шанс сохраняет того же врага',()=>{
  const r=fight('spiked-hedgehog');r.rng=()=>.999;r.state='ready';r.cleared=31;r.startFloor();
  assert.notEqual(r.enemyRarity,'rare');
  const d=fight('almost-immortal-grandpa');d.enemy.deathSaves=2;d.enemy.hp=1;d.hero.hp=0;d.state='second-chance';d.revive();
  assert.equal(d.enemyId,'almost-immortal-grandpa');assert.equal(d.enemy.deathSaves,0);assert.equal(d.enemy.hp,d.enemy.maxHp);
});
test('Гоблин-падла атакует первым даже против очень быстрого героя, затем ждёт свой интервал',()=>{
  const r=fight('goblin-padla');r.hero.speed=1000;r.nextHero=.001;r.hero.hp=r.hero.maxHp=10000;r.enemy.hp=10000;
  const hits=r.tick(.002).filter(x=>x.type==='hit');
  assert.equal(hits[0].from,'enemy');assert.equal(hits[1].from,'hero');
  assert.equal(hits.filter(x=>x.from==='enemy').length,1);assert.ok(r.nextEnemy>r.time);
});
test('Шипастик отражает потерянный HP с общим лимитом на всю атаку мультикаста',()=>{
  const r=training(fight('spiked-hedgehog'));r.hero.attack=1000;r.hero.hitsPerAttack=2;r.hero.secondHitScale=1;
  const hits=[];r.strike(true,hits,1);r.strike(true,hits,2);
  assert.equal(r.hero.hp,9980);assert.equal(hits.filter(x=>x.reflected).length,1);
  assert.equal(hits.filter(x=>x.from==='hero').reduce((s,x)=>s+x.damage,0),2000);
  assert.equal(r.enemy.reflectionSpent,20);
});
test('Отражение не учитывает overkill, уважает броню и не запускает вампиризм само по себе',()=>{
  const r=training(fight('spiked-hedgehog'));r.enemy.hp=10;r.hero.attack=100000;r.hero.defense=0;
  const hits=[];r.strike(true,hits);assert.equal(r.hero.hp,9998);assert.equal(r.state,'reward');
  assert.equal(hits.find(x=>x.reflected).damage,2);
  const a=training(fight('spiked-hedgehog'));a.hero.defense=10;a.strike(true,[]);
  assert.equal(a.hero.hp,9990);
});
test('Гибель от отражения на смертельном ударе не выдаёт награду и допускает второй шанс',()=>{
  const r=fight('spiked-hedgehog');r.hero.hp=1;r.hero.defense=0;r.hero.attack=10000;r.enemy.hp=10;
  r.strike(true,[]);assert.equal(r.state,'second-chance');assert.equal(r.cleared,30);assert.equal(r.offers.length,0);
  assert.ok(r.revive());assert.equal(r.enemy.hp,r.enemy.maxHp);
});
test('Наркомаг лечится один раз ниже 25%, но не на пороге и не после смерти',()=>{
  const r=training(fight('pharmacy-narcomage'));r.enemy.maxHp=1000;r.enemy.hp=350;
  r.strike(true,[]);assert.equal(r.enemy.hp,250);assert.ok(!r.enemy.emergencyHealUsed);
  r.hero.attack=1;r.strike(true,[]);assert.equal(r.enemy.hp,549);assert.ok(r.enemy.emergencyHealUsed);
  r.enemy.hp=200;r.hero.attack=10;r.strike(true,[]);assert.equal(r.enemy.hp,190);
  const dead=training(fight('pharmacy-narcomage'));dead.enemy.hp=20;dead.strike(true,[]);
  assert.equal(dead.state,'reward');assert.ok(!dead.enemy.emergencyHealUsed);
});
test('Берсерк отвечает один раз после трёх полных атак, от своей силы, вместо обычного удара',()=>{
  const r=training(fight('patient-berserker'));r.hero.attack=1000;r.hero.hitsPerAttack=2;r.hero.secondHitScale=1;
  const hits=[];for(let cycle=0;cycle<2;cycle++){r.strike(true,hits,1);r.strike(true,hits,2);}
  assert.equal(r.hero.hp,10000);r.strike(true,hits,1);assert.equal(r.hero.hp,10000);r.strike(true,hits,2);
  assert.equal(r.hero.hp,9970);assert.equal(hits.filter(x=>x.counter).length,1);
  assert.equal(r.nextEnemy,r.time+1/r.enemy.speed);
});
test('Убитый берсерк не контратакует; ответ уважает уклонение и не порождает цепочки',()=>{
  const r=training(fight('patient-berserker'));r.enemy.heroAttackCycles=2;r.enemy.hp=1;
  const hits=[];r.strike(true,hits);assert.equal(r.state,'reward');assert.equal(hits.filter(x=>x.counter).length,0);
  const a=training(fight('patient-berserker'));a.enemy.heroAttackCycles=2;a.hero.evadeEvery=1;a.strike(true,[]);
  assert.equal(a.hero.hp,10000);
});
test('Доктор уменьшает фласку, вампиризм и рост HP ровно на 60%; награды не ослабляет',()=>{
  const r=fight('doctor-malakhrenov','succubus');r.hero.hp=1;
  assert.equal(r.healingMultiplier,.4);assert.equal(flaskState(r).healPercent,30);
  assert.equal(r.useConsumable('sturdy-flask'),36);assert.equal(r.hero.hp,37);
  r.hero.hp=r.hero.maxHp;r.leech(100,[]);assert.equal(r.hero.maxHp,124);assert.equal(r.hero.hp,124);
  r.state='reward';assert.equal(r.healingMultiplier,1);
  r.hero.hp=1;r.offers=[{id:'potion',effects:[{stat:'hp',add:45}]}];r.chooseReward('potion');
  assert.equal(r.hero.hp,46);assert.equal(r.hero.defense,2);
});
test('Вампиризм против шипастика разрешён, блокировка Вольфа не меняется',()=>{
  const r=training(fight('spiked-hedgehog','succubus'));r.hero.hp=100;r.hero.maxHp=1000;r.strike(true,[]);
  assert.equal(r.hero.hp,90);assert.ok(!r.lifeStealBlocked);
  const w=new Run('succubus');w.cleared=59;w.startFloor();w.beginBossFight();const before=w.hero.maxHp;w.leech(1000,[]);assert.equal(w.hero.maxHp,before);
});
test('Рыцарь уменьшает все попадания третьей атаки вдвое и отвечает своей силой',()=>{
  const r=training(fight('reflection-knight'));r.hero.hitsPerAttack=2;r.hero.secondHitScale=1;
  const hits=[];for(let c=0;c<3;c++){r.strike(true,hits,1);r.strike(true,hits,2);}
  assert.deepEqual(hits.filter(x=>x.from==='hero').map(x=>x.damage),[100,100,100,100,50,50]);
  assert.equal(r.hero.hp,9980);assert.equal(hits.filter(x=>x.counter).length,1);
});
test('Дед спасается ровно два раза, линейно усиливается и допускает следующее попадание комбо',()=>{
  const r=fight('almost-immortal-grandpa');const a=r.enemyStart.attack,s=r.enemyStart.speed;
  r.hero.attack=100000;r.enemy.hp=10;r.enemy.maxHp=1000;r.hero.hitsPerAttack=2;r.hero.secondHitScale=1;
  r.strike(true,[],1);assert.equal(r.enemy.hp,800);assert.equal(r.enemy.deathSaves,1);
  assert.ok(Math.abs(r.enemy.attack-a*1.15)<1e-9);assert.ok(Math.abs(r.enemy.speed-s*1.1)<1e-9);
  r.strike(true,[],2);assert.equal(r.enemy.hp,800);assert.equal(r.enemy.deathSaves,2);
  assert.ok(Math.abs(r.enemy.attack-a*1.3)<1e-9);assert.ok(Math.abs(r.enemy.speed-s*1.2)<1e-9);
  r.strike(true,[],1);assert.equal(r.state,'reward');assert.equal(r.cleared,71);
});
test('Телеметрия считает урон отражения, но не записывает его как обычную атаку',()=>{
  const t=createTelemetry({version:'0.1.3',enabled:true,endpoint:'',schedule:()=>1,cancel:()=>{}});t.setPreference('enabled');
  const r=training(fight('spiked-hedgehog'));r.observer=t.observe;t.begin(r);r.strike(true,[]);t.finish(r,'retreat');
  const x=t.queue.entries.at(-1).event;
  assert.equal(x.enemy_id,'spiked-hedgehog');assert.equal(x.counters.damage_taken,20);assert.equal(x.counters.enemy_attacks,0);assert.equal(x.counters.enemy_hits,1);
  assert.equal(x.enemies['spiked-hedgehog'].damage_dealt,20);
});
test('Описание способности содержит новое имя и не требует постоянных счётчиков на HUD',()=>{
  const r=fight('goblin-padla');r.enemyPortraitUrl='./art/goblin-padla.png';const html=enemyDetails(r,true);
  assert.match(html,/Гоблин-падла/);assert.match(html,/Подлый удар/);assert.match(html,/data-was-paused="true"/);assert.match(html,/role="dialog"/);
});
