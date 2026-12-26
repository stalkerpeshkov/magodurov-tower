import {REWARD_BY_ID} from '../data.js';
import {offerDeal,settleDeal} from './deals.js';
import {SLOT,SLOGANS,CATEGORIES,EFFECTS,FALLBACK,CATEGORY_BY_ID} from './config.js';
const cosmeticRandom=()=>{try{const n=new Uint32Array(1);globalThis.crypto.getRandomValues(n);return n[0]/4294967296;}catch{return 0.5;}};
const pick=(xs,rng)=>xs[Math.min(xs.length-1,Math.floor(rng()*xs.length))];
export function applicable(effect,run){const p=effect.params;if(p.critical&&run.hero.criticalEvery<=0)return false;if(p.noLeech&&run.hero.lifeStealRate<=0)return false;if(effect.id==='heroic_belly'&&run.effects.has(effect.id))return false;if(p.item&&!run.eventItemPool('rare').length)return false;if(p.fortune&&!run.eventItemPool('enhanced').length)return false;return true;}
export function rollSlot(run,rng=Math.random){let ticket=rng()*100;let cat=CATEGORIES.at(-1);for(const c of CATEGORIES){ticket-=c.weight;if(ticket<0){cat=c;break;}}if(cat.id==='jackpot')return {category:cat.id,effectId:'jackpot',itemIds:run.drawEventOffers('legendary',rng).map(x=>x.id)};const pool=EFFECTS.filter(e=>e.category===cat.id&&applicable(e,run));const effectId=pool.length?pick(pool,rng).id:FALLBACK[cat.id];const result={category:cat.id,effectId};if(EFFECTS.find(e=>e.id===effectId)?.params.item)result.itemId=pick(run.eventItemPool('rare'),rng).id;return result;}
export const RANDOM_EVENTS=[{...SLOT,eligible:run=>run.cleared>=SLOT.minFloor&&(run.cleared+1)%10!==0,roll:rollSlot,complete:run=>{run.state='ready';}}];
export class RandomEventManager {
 constructor(run,rng=Math.random,cosmeticRng=cosmeticRandom){Object.defineProperty(this,'run',{value:run});this.rng=rng;this.cosmeticRng=cosmeticRng;this.checked=new Set();this.lastAppeared=-Infinity;this.sequence=0;this.current=null;}
 offer(){
   const run=this.run;
   if(run.state!=='ready'||this.checked.has(run.cleared))return false;
   this.checked.add(run.cleared);
   const cooldown=this.current?.choices ? 7 : SLOT.interval;
   if(!RANDOM_EVENTS[0].eligible(run)||run.loanDebt||run.cleared-this.lastAppeared<cooldown)return false;
   const ticket=this.rng();
   let event;
   if(ticket<SLOT.chance) event={id:SLOT.id,sloganId:pick(SLOGANS,this.cosmeticRng).id};
   else if(run.cleared>10 && ticket<SLOT.chance+.09) event=offerDeal(run,this.rng,this.current?.id);
   if(!event)return false;
   return this.open(event);
 }
 open(event){
   const run=this.run;
   this.lastAppeared=run.cleared;
   this.current={sloganId:null,...event,instanceId:event.id+'-'+(++this.sequence)+'-'+run.cleared,
     floor:run.cleared,status:'offered',result:null,applied:false};
   run.state='random-event';
   this.emit('random_event_spawned');
   return true;
 }
 choose(index){
   const e=this.current;
   if(this.run.state!=='random-event'||e?.status!=='offered'||!Number.isInteger(index)||!e.choices?.[index])return false;
   const item=REWARD_BY_ID[e.choices[index]],before={...this.run.combatHero};
   e.status='result';
   this.emit('random_event_accepted',{itemId:item.id});
   e.result={message:settleDeal(this.run,e,item,this.rng)};
   e.applied=true;
   this.emit('random_event_effect_applied',{before,after:{...this.run.combatHero},itemId:e.reward??item.id});
   return true;
 }
 emit(type,extra={}){const e=this.current;if(!e)return;this.run.emit(type,{eventId:e.id,instanceId:e.instanceId,floor:e.floor,sloganId:e.sloganId,status:e.status,category:e.result?.category??null,effectId:e.result?.effectId??null,...extra});}
 skip(){if(this.run.state!=='random-event'||this.current?.status!=='offered')return false;this.current.status='skipped';this.emit('random_event_skipped');this.run.state='ready';return true;}
 accept(now=Date.now()){if(this.current?.choices||this.run.state!=='random-event'||this.current?.status!=='offered')return false;this.current.status='spinning';this.current.result=rollSlot(this.run,this.rng);this.current.finishAt=now+SLOT.durationMs;this.emit('random_event_accepted');return true;}
 settle(now=Date.now()){const e=this.current;if(this.run.state!=='random-event'||e?.status!=='spinning'||now<e.finishAt)return false;e.status='result';if(!e.applied){e.applied=true;this.run.applyEventResult(e.result,e.instanceId);this.emit('goblin_slot_finished');}return true;}
 continue(){if(this.run.state!=='random-event'||this.current?.status!=='result')return false;if(this.current.result.effectId==='jackpot')return false;this.run.state='ready';return true;}
 get category(){return CATEGORY_BY_ID[this.current?.result?.category];}
}
