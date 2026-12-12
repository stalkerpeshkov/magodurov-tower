import {floorFactors} from '../src/scaling.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ENEMIES,enemiesForFloor,BOSSES, bossForFloor,BALANCE} from '../src/data.js';
import {Run,seededRandom,enemyForFloor} from '../src/game.js';

test('новые противники открываются по этажам, Ким появляется с 16-го',()=>{
 assert.equal(ENEMIES.length,19);
 assert.equal(enemiesForFloor(1).length,3);assert.equal(enemiesForFloor(4).length,3);assert.equal(enemiesForFloor(5).length,4);
 assert.equal(enemiesForFloor(6).length,7);assert.equal(enemiesForFloor(9).length,7);
 assert.equal(enemiesForFloor(11).length,10);assert.equal(enemiesForFloor(15).length,10);
 assert.equal(enemiesForFloor(16).length,12);assert.equal(enemiesForFloor(100).length,19);
 for(const floor of [1,5,6,9,11,16,19,21]){
  const found=new Set();
  for(let seed=0;seed<500;seed++){
   const run=new Run('barbarian',seededRandom(seed));run.cleared=floor-1;run.startFloor();
   assert.ok(enemiesForFloor(floor).some(e=>e.id===run.enemyId));found.add(run.enemyId);
  }
  assert.equal(found.size,enemiesForFloor(floor).length);
 }
});

test('новые враги используют общий рост характеристик и сохраняются при возрождении',()=>{
 for(const enemy of ENEMIES.filter(e=>e.minFloor)){
  const pool=enemiesForFloor(enemy.minFloor);const total=pool.reduce((s,e)=>s+(e.weight??1),0);const before=pool.slice(0,pool.indexOf(enemy)).reduce((s,e)=>s+(e.weight??1),0);const rng=()=> (before+(enemy.weight??1)/2)/total;
  const run=new Run('archer',rng);run.cleared=enemy.minFloor-1;run.startFloor();
  assert.equal(run.enemyId,enemy.id);assert.equal(run.isBoss,false);
  const [hp,attack,,speed]=floorFactors(run.floor); assert.equal(run.enemy.maxHp,Math.round(enemy.stats.maxHp*(1+BALANCE.hpGrowth*(run.floor-1))*hp));
  assert.equal(run.enemy.attack,Math.round(enemy.stats.attack*(1+BALANCE.attackGrowth*(run.floor-1))*attack));
  assert.equal(run.enemy.speed,enemy.stats.speed*speed);
  const picture={...run.enemyPresentation};const name=run.enemyName;
  run.hero.hp=0;run.state='second-chance';assert.ok(run.revive());
  assert.equal(run.enemyName,name);assert.deepEqual(run.enemyPresentation,picture);assert.equal(run.enemy.hp,run.enemy.maxHp);
 }
});

test('открытие новых врагов не заменяет боссов на каждом десятом этаже',()=>{
 for(const floor of [10,20,30,40,50,60]){
  const run=new Run('mage',seededRandom(21));run.cleared=floor-1;run.startFloor();
  assert.equal(run.enemyId,bossForFloor(floor).id);assert.equal(run.state,'boss-intro');
 }
});

test('Ким и Госпожа Пронхабл — редкие враги, редкость сохраняется при возрождении',()=>{
 let kim=0;const counts=new Map();
 for(let seed=0;seed<50000;seed++){
  const enemy=enemyForFloor(16,seededRandom(seed));counts.set(enemy.id,(counts.get(enemy.id)??0)+1);
  kim+=enemy.id==='sarcastic-kim';
 }
 assert.ok(kim/50000>0.018&&kim/50000<0.026);
 const common=new Set(ENEMIES.filter(e=>!e.rarity).map(e=>e.id));
 for(const [id,count]of counts)if(common.has(id))assert.ok(count>kim*4);
 const lady=counts.get('lady-pronhabl');assert.ok(lady/50000>0.018&&lady/50000<0.026);
 const run=new Run('barbarian',()=>9.1/9.6);run.cleared=15;run.startFloor();
 assert.equal(run.enemyId,'sarcastic-kim');assert.equal(run.enemyRarity,'rare');
 run.state='second-chance';run.hero.hp=0;assert.ok(run.revive());assert.equal(run.enemyRarity,'rare');
 run.state='ready';run.cleared=19;run.startFloor();assert.equal(run.enemyRarity,'boss');
 const screens=new Run('mage',()=>9.3/9.6);screens.cleared=15;screens.startFloor();
 assert.equal(screens.enemyId,'lady-pronhabl');assert.equal(screens.enemyRarity,'rare');
});

test('Иркутский тюлень — редкий противник с пятого этажа и общим весом редких врагов',()=>{
 const seal=ENEMIES.find(e=>e.id==='irkutsk-seal');
 assert.equal(seal.rarity,'rare');assert.equal(seal.minFloor,5);assert.equal(seal.weight,0.2);
 for(let floor=1;floor<5;floor++)assert.ok(!enemiesForFloor(floor).includes(seal));
 assert.ok(enemiesForFloor(5).includes(seal));
 let encounters=0;
 for(let seed=0;seed<20000;seed++)encounters+=enemyForFloor(5,seededRandom(seed)).id===seal.id;
 assert.ok(encounters/20000>0.055&&encounters/20000<0.07);
 const run=new Run('barbarian',()=>0.999);run.cleared=4;run.startFloor();
 assert.equal(run.enemyId,seal.id);assert.equal(run.enemyRarity,'rare');assert.equal(run.floor,5);
 assert.equal(run.enemy.hp,148);assert.equal(run.enemy.attack,15);assert.equal(run.enemy.defense,4);
});
