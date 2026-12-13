import {Run,seededRandom,rewardOffers} from '../src/game.js';
import {HEROES} from '../src/data.js';
// Controlled comparison: synthetic 69 picks, identical builds on each floor.
const builds={
 speed:['archmage-boots','boots','hustle-socks'],
 attack:['third-gen-relic','pretenders-relic','titan-axe','axe','argument-fork'],
 drain:['counts-gift','boots','axe'],
 reflect:['armor','heart','confidence-pot'],
 defense:['folya-blessing','paladin-shield','armor','confidence-pot'],
 health:['second-heart','heart','health-certificate'],
 crit:['laser-designator','safety-textbook','boots'],
 multi:['strange-device','axe','boots'],
};
const floors=[50,60,70,80,90,0];
const groups={};
for(const hero of Object.keys(HEROES))for(const [key,priority] of Object.entries(builds)){
 for(let seed=1;seed<=100;seed++){
  const rng=seededRandom(seed);
  const base=new Run(hero,rng);
  for(let n=1;n<=69;n++){
    if(n===50)base.defeatedBosses.add('boss-vaitran');
    const cards=rewardOffers(n,rng,base.items,hero,null,base.consumables,base.defeatedBosses);
    const ids=[...priority,'offensive-shield','bowel-curse','strange-device','axe','armor','heart','boots'];
    const choice=ids.map(id=>cards.find(x=>x.id===id)).find(Boolean)??cards.find(x=>!x.skipFloor);
    base.applyReward(choice);
  }
  for(const floor of floors){
    const r=new Run(hero,seededRandom(seed));
    r.hero={...base.hero,hp:base.hero.maxHp};r.items=[...base.items];
    if(key==='reflect')r.effects.add('mirror_armor','sim');
    const stage=floor||70;
    r.cleared=stage-1;r.startFloor();r.beginBossFight();
    if (!floor) r.wantedStart=null; // Same encounter without stars for comparison.
    const events=r.tick(600);
    if(r.state==='battle')throw Error('timeout');
    const max=events.some(e=>e.type==='wanted'&&e.level===5);
    for(const label of ['all',hero,key]){
      const g=groups[label]??={wins:floors.map(()=>0),five:0,survived:0};
      if(r.cleared===stage)g.wins[floors.indexOf(floor)]++;
      if(max){g.five++;if(r.cleared===floor)g.survived++}
    }
  }
 }
}
console.table(Object.entries(groups).map(([name,g])=>({name,...Object.fromEntries(floors.map((f,i)=>[f||'control',g.wins[i]])),five:g.five,survived:g.survived})));
