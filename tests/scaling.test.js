import {test} from 'node:test';
import assert from 'node:assert/strict';
import {floorFactors, scaleEnemy} from '../src/scaling.js';
import {BALANCE} from '../src/data.js';
import {Run,seededRandom} from '../src/game.js';

test('unchanged enemy stats on floors 1–30',()=>{
 for(let f=1;f<=30;f++){
  const e={maxHp:103,attack:11,defense:2,speed:0.7};
  const boss=f%10===0;
  scaleEnemy(e,f,boss,BALANCE);
  assert.equal(e.maxHp,Math.round(103*(1+.17*(f-1))*(boss?1.2:1)));
  assert.equal(e.attack,Math.round(11*(1+.12*(f-1))*(boss?1.05:1)));
  assert.equal(e.defense,2+Math.floor((f-1)/4));
  assert.equal(e.speed,.7);
 }
});
test('continuous growth and bounded speed past 650',()=>{
 let prev=floorFactors(30);
 for(let f=31;f<=1000;f++){
  const next=floorFactors(f);
  next.forEach((v,i)=>assert.ok(Number.isFinite(v)&&v>=prev[i]&&v-prev[i]<.02));
  prev=next;
 }
 assert.equal(prev[3],floorFactors(650)[3]);
});
test('special bosses retain mechanics and use scaled speed after revival',()=>{
 for(const [floor,id] of [[50,'boss-vaitran'],[60,'boss-baby-wolf'],[100,'boss-folika'],[650,'boss-baby-wolf']]){
  const r=new Run('mage',seededRandom(3));
  r.cleared=floor-1;r.startFloor();r.beginBossFight();
  assert.equal(r.enemyId,id);
  const speed=r.enemy.speed;
  r.hero.hp=1;r.hero.attack=1;r.tick(100);
  assert.equal(r.state,'second-chance');
  r.revive();
  assert.equal(r.enemy.speed,speed);
  assert.equal(r.nextEnemy,1/speed);
 }
});
