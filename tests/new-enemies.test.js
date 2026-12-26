import {floorFactors} from '../src/scaling.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ENEMIES,enemiesForFloor,BOSSES, bossForFloor,BALANCE} from '../src/data.js';
import {Run,seededRandom,enemyForFloor} from '../src/game.js';

test('новые противники открываются по этажам, Ким появляется с 16-го',()=>{
 assert.equal(ENEMIES.length,25);
 assert.equal(enemiesForFloor(1).length,3);assert.equal(enemiesForFloor(4).length,3);assert.equal(enemiesForFloor(5).length,10);
 assert.equal(enemiesForFloor(6).length,13);assert.equal(enemiesForFloor(9).length,13);
 assert.equal(enemiesForFloor(11).length,16);assert.equal(enemiesForFloor(15).length,16);
 assert.equal(enemiesForFloor(16).length,18);assert.equal(enemiesForFloor(100).length,24);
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
  const [hp,attack,,speed]=floorFactors(run.floor); assert.equal(run.enemy.maxHp,Math.round(enemy.stats.maxHp*(1+.6*Math.max(0,run.floor-50)/50)*(1+BALANCE.hpGrowth*(run.floor-1))*hp));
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
 const run=new Run('barbarian',()=>enemyRoll(16,'sarcastic-kim'));run.cleared=15;run.startFloor();
 assert.equal(run.enemyId,'sarcastic-kim');assert.equal(run.enemyRarity,'rare');
 run.state='second-chance';run.hero.hp=0;assert.ok(run.revive());assert.equal(run.enemyRarity,'rare');
 run.state='ready';run.cleared=19;run.startFloor();assert.equal(run.enemyRarity,'boss');
 const screens=new Run('mage',()=>enemyRoll(16,'lady-pronhabl'));screens.cleared=15;screens.startFloor();
 assert.equal(screens.enemyId,'lady-pronhabl');assert.equal(screens.enemyRarity,'rare');
});

test('Иркутский тюлень — редкий противник с пятого этажа и общим весом редких врагов',()=>{
 const seal=ENEMIES.find(e=>e.id==='irkutsk-seal');
 assert.equal(seal.rarity,'rare');assert.equal(seal.minFloor,5);assert.equal(seal.weight,0.2);
 for(let floor=1;floor<5;floor++)assert.ok(!enemiesForFloor(floor).includes(seal));
 assert.ok(enemiesForFloor(5).includes(seal));
 let encounters=0;
 for(let seed=0;seed<20000;seed++)encounters+=enemyForFloor(5,seededRandom(seed)).id===seal.id;
 assert.ok(encounters/20000>0.044&&encounters/20000<0.056);
 const run=new Run('barbarian',()=>enemyRoll(5,seal.id));run.cleared=4;run.startFloor();
 assert.equal(run.enemyId,seal.id);assert.equal(run.enemyRarity,'rare');assert.equal(run.floor,5);
 assert.equal(run.enemy.hp,148);assert.equal(run.enemy.attack,15);assert.equal(run.enemy.defense,4);
});

test('Мадам Кандибобер появляется на тех же условиях, что и тюлень',()=>{
 const seal=ENEMIES.find(e=>e.id==='irkutsk-seal');
 const madame=ENEMIES.find(e=>e.id==='madame-kandibober');
 assert.equal(madame.minFloor,seal.minFloor);
 assert.equal(madame.rarity,seal.rarity);
 assert.equal(madame.weight,seal.weight);
 assert.deepEqual(madame.stats,seal.stats);
 for(let floor=1;floor<5;floor++)assert.ok(!enemiesForFloor(floor).includes(madame));
 assert.equal(enemyForFloor(5,()=>enemyRoll(5,madame.id)),madame);
 assert.notEqual(enemyForFloor(31,()=>3.3/4,'rare').rarity,'rare');
});

test('Омская птица делит условия встречи и статы с тюленем и Мадам Кандибобер',()=>{
 const [seal,madame,bird]=['irkutsk-seal','madame-kandibober','omsk-bird'].map(id=>ENEMIES.find(e=>e.id===id));
 for(const key of ['minFloor','rarity','weight','stats']) {
  assert.deepEqual(bird[key],seal[key]);
  assert.deepEqual(bird[key],madame[key]);
 }
 for(let floor=1;floor<5;floor++) assert.ok(!enemiesForFloor(floor).includes(bird));
 const run=new Run('barbarian',()=>enemyRoll(5,bird.id)); run.cleared=4; run.startFloor();
 assert.equal(run.enemyId,bird.id); assert.equal(run.enemyRarity,'rare'); assert.equal(run.enemy.hp,148);
 assert.notEqual(enemyForFloor(31,()=>0.999,'rare').rarity,'rare');
});

test('Сборщик косарей — редкий противник с весом и характеристиками тюленя',()=>{
 const seal=ENEMIES.find(e=>e.id==='irkutsk-seal');
 const toll=ENEMIES.find(e=>e.id==='stump-tollkeeper');
 for(const key of ['minFloor','rarity','weight','stats']) assert.deepEqual(toll[key],seal[key]);
 for(let floor=1;floor<5;floor++) assert.ok(!enemiesForFloor(floor).includes(toll));
 const run=new Run('barbarian',()=>enemyRoll(5,toll.id)); run.cleared=4; run.startFloor();
 assert.equal(run.enemyId,toll.id); assert.equal(run.enemyRarity,'rare'); assert.equal(run.enemy.hp,148);
});

test('Эксперты с района — один редкий противник с характеристиками тюленя',()=>{
 const seal=ENEMIES.find(e=>e.id==='irkutsk-seal');
 const duo=ENEMIES.find(e=>e.id==='district-duo');
 for(const key of ['minFloor','rarity','weight','stats']) assert.deepEqual(duo[key],seal[key]);
 for(let floor=1;floor<5;floor++) assert.ok(!enemiesForFloor(floor).includes(duo));
 const run=new Run('barbarian',()=>enemyRoll(5,duo.id)); run.cleared=4; run.startFloor();
 assert.equal(run.enemyId,duo.id); assert.equal(run.enemyRarity,'rare'); assert.equal(run.enemy.hp,148);
 assert.equal(run.enemyAbility,null);
});

test('Подземный житель входит в общий пул редких мем-противников',()=>{
 const enemy=ENEMIES.find(e=>e.id==='underground-dweller');
 const peer=ENEMIES.find(e=>e.id==='district-duo');
 for(const key of ['minFloor','weight','rarity','stats'])assert.deepEqual(enemy[key],peer[key]);
 assert.ok(!enemiesForFloor(4).includes(enemy));
 const run=new Run('mage',()=>enemyRoll(5,enemy.id));run.cleared=4;run.startFloor();
 assert.equal(run.enemyId,enemy.id);
 assert.equal(run.enemyAbility,null);
 assert.equal(run.enemy.hp,148);
});

test('Дочь Игоря меняет только облик при половине HP',()=>{
 const id='igor-daughter';
 for(let floor=1;floor<=100;floor++){
   const available=enemiesForFloor(floor).some(e=>e.id===id);
   assert.equal(available,(floor>=5&&floor<=29)||(floor>=51&&floor<=55));
 }
 for(const floor of [5,9,10,11,15,19,20,21,29,30,50,51,55]){
   const r=new Run('mage');
   r.cleared=floor-1;
   if(floor%10!==0) r.rng=()=>enemyRoll(floor,id);
   r.startFloor();
   if(floor%10===0){assert.equal(r.enemyId,bossForFloor(floor).id);continue}
   assert.equal(r.enemyRarity,'rare');
   r.enemy.hp=r.enemy.maxHp/2+1;
   assert.equal(r.enemySpriteId,id);
   r.enemy.hp--;
   assert.equal(r.enemySpriteId,'igor-daughter-rage');
   assert.equal(r.enemyId,id);
 }
});

function enemyRoll(floor,id){
 const pool=enemiesForFloor(floor);
 const index=pool.findIndex(e=>e.id===id);
 assert.ok(index>=0);
 const sum=a=>a.reduce((s,e)=>s+(e.weight??1),0);
 return (sum(pool.slice(0,index))+(pool[index].weight??1)/2)/sum(pool);
}
