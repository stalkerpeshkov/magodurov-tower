// Paired comparisons, same gear, same RNG, one effect removed in control.
import {Run,seededRandom} from '../src/game.js';
import {HEROES,REWARD_BY_ID} from '../src/data.js';
import {builds,finishers} from '../src/builds.js';
import {slow} from '../src/synergies.js';
import assert from 'node:assert/strict';

const cases=[...builds,...finishers].map(({id,requiresItem})=>[id,[requiresItem,id].filter(Boolean)]);
cases.push(['blast',['bad-yogurt','kid-matches']],['slow',['bad-yogurt','rust-grater']]);
const gear=['axe','boots','armor','heart','confidence-pot','health-certificate','hustle-socks','argument-fork'];
function battle(hero,seed,floor,id,items,control){
  const rng=seededRandom(seed);
  const r=new Run(hero,seededRandom(100000+seed));
  for(let i=0;i<floor-3;i++)r.applyReward(REWARD_BY_ID[gear[Math.floor(rng()*gear.length)]]);
  for(const item of items)r.applyReward(REWARD_BY_ID[item]);
  r.activeSets.clear(); // Compare item effects without set bonuses.
  r.hero.hp=Math.ceil(r.hero.maxHp*(.25+.75*rng()));
  r.cleared=floor-1;
  r.startFloor();
  r.beginBossFight();
  const normal=slow.normal,boss=slow.boss;
  if(control){
    if(id==='blast')r.status.blastReady=Infinity;
    else if(id==='slow')slow.boss=slow.normal=1;
    else if(id==='odd-bandage')r.items=r.items.filter(x=>x!==id);
    else r.status.owned.delete(id);
  }
  try{
    r.tick(1.5);
    if(r.hero.hp<r.hero.maxHp*.45)r.useConsumable('sturdy-flask');
    r.tick(300);
    assert.notEqual(r.state,'battle');
    return {win:Number(r.cleared===floor),hp:r.hero.hp/r.hero.maxHp};
  }finally{slow.normal=normal;slow.boss=boss;}
}
for(const floor of [19,20,50]){
  for(const [id,items] of cases){
    let n=0,w=0,c=0,delta=0;
    for(const hero of Object.keys(HEROES))for(let seed=1;seed<=250;seed++){
      const a=battle(hero,seed,floor,id,items,false),b=battle(hero,seed,floor,id,items,true);
      w+=a.win;c+=b.win;delta+=a.hp-b.hp;n++;
    }
    console.log(floor,id,n,w,c,((w-c)*100/n).toFixed(1),(delta*100/n).toFixed(2));
  }
}
