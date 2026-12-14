import {Run,seededRandom,rewardOffers} from '../src/game.js';
import {HEROES} from '../src/data.js';
// Defaults to floor-1 picks. Pass a number for identical builds across encounters.
const fixed=Number(process.argv[2]);
const builds={
 mixed:['counts-gift','laser-designator','strange-device','boots','axe','safety-textbook'],
 speed:['archmage-boots','boots','hustle-socks'],
 attack:['third-gen-relic','pretenders-relic','titan-axe','axe','argument-fork'],
 drain:['counts-gift','boots','axe'],
 reflect:['armor','heart','confidence-pot'],
 defense:['folya-blessing','paladin-shield','armor','confidence-pot'],
 health:['second-heart','heart','health-certificate'],
 crit:['laser-designator','safety-textbook','boots'],
 multi:['strange-device','axe','boots'],
};
const floors=[50,60,70,80,90,100];
const groups={};
for(const hero of Object.keys(HEROES))for(const [key,priority] of Object.entries(builds)){
 for(let seed=1;seed<=100;seed++){
  const rng=seededRandom(seed);
  const base=new Run(hero,rng);
  for(let n=1;n<=(fixed||99);n++){
    if(n===50)base.defeatedBosses.add('boss-vaitran');
    if(n===70)base.defeatedBosses.add('boss-vice-city-duo');
    base.cleared=n;
    const cards=rewardOffers(n,rng,base.items,hero,null,base.consumables,base.defeatedBosses);
    const ids=[...priority,'offensive-shield','bowel-curse','strange-device','axe','armor','heart','boots'];
    const choice=ids.map(id=>cards.find(x=>x.id===id)).find(Boolean)??cards.find(x=>!x.skipFloor);
    base.applyReward(choice);
    if (fixed ? n!==fixed : !floors.includes(n+1)) continue;
    for(const floor of fixed?floors:[n+1]){
      const r=new Run(hero,seededRandom(seed));
      r.hero={...base.hero,hp:base.hero.maxHp};r.items=[...base.items];
      if(key==='reflect')r.effects.add('mirror_armor','sim');
      const stage=floor;
      r.cleared=stage-1;r.startFloor();r.beginBossFight();
      const events=r.tick(600);
      if(r.state==='battle')throw Error('timeout');
      for(const label of ['all',hero,key,hero+'/'+key]){
        const g=groups[label]??={n:0,wins:{},first:0,third:0};
        if(floor===80)g.n++;
        if(floor===90){
          const n=events.filter(e=>e.type==='patch').length;
          if(n)g.first++;
          if(n>=3)g.third++;
        }
        g.wins[floor]=(g.wins[floor]||0)+Number(r.cleared===stage);
      }
    }
  }
 }
}
console.log(JSON.stringify(groups,null,2));
