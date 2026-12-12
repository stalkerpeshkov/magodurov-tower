import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,seededRandom} from '../src/game.js';
function fight(id){
 const r=new Run(id,seededRandom(42));r.startFloor();
 r.enemy.hp=r.enemy.maxHp=9999;r.enemy.defense=5;r.nextEnemy=999;
 return r;
}
test('Пыхтин пробивает защиту обоими попаданиями третьей атаки',()=>{
 const r=fight('mage');r.hero.hitsPerAttack=2;
 assert.deepEqual(r.tick(2.3).filter(e=>e.type==='hit').map(e=>e.damage),[12,12,12,12,17,17]);
});
test('Астарионэль ускоряется один раз, после десятой атаки',()=>{
 const r=fight('archer');r.hero.hitsPerAttack=2;
 r.tick(9.5/1.65);assert.equal(r.combatHero.speed,1.65);
 r.tick(1/1.65);assert.ok(Math.abs(r.nextHero-10/1.65-1/1.815)<1e-8);
 r.tick(10);assert.equal(r.combatHero.speed,1.65*1.1);
 r.resetCombat();assert.equal(r.combatHero.speed,1.65);
});
test('Ярость выключается при 35%',()=>{
 const r=fight('barbarian'),ev=[];r.hero.hp=55;r.strike(true,ev);r.hero.hp=56;r.strike(true,ev);
 assert.deepEqual(ev.map(x=>x.damage),[17,14]);
});
test('Игрушка только при пересечении порога, включая Вольфа, откат 11 этажей',()=>{
 const r=fight('barbarian');r.items.push('favorite-toy');
 for(const [floor,hp] of [[60,71],[60,31],[70,31],[71,71]]){
  r.cleared=floor-1;r.state='ready';r.startFloor();if(r.isBoss)r.beginBossFight();
  r.hero.hp=32;r.enemy.attack=6;r.strike(false,[]);assert.equal(r.hero.hp,hp);
 }
 r.floor=82;r.hero.hp=1;r.strike(false,[]);assert.equal(r.hero.hp,0);
});
test('Лимит роста не сбрасывается вторым шансом',()=>{
 const r=fight('succubus');r.leech(100,[]);r.state='second-chance';r.revive();r.leech(100,[]);
 assert.equal(r.hero.maxHp,122);r.state='ready';r.cleared=1;r.startFloor();r.leech(100,[]);assert.equal(r.hero.maxHp,124);
});
