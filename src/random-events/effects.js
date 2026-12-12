import {EFFECT_BY_ID} from './config.js';
export class ActiveEffects {
 constructor(onChange=()=>{}) {this.entries=[];this.onChange=onChange;}
 has(id){return this.entries.some(e=>e.id===id);}
 get(id){return this.entries.find(e=>e.id===id);}
 add(id,instanceId){const def=EFFECT_BY_ID[id];if(!def)throw Error('Unknown effect');const old=this.get(id);if(old){if(def.duration.unit!=='run')old.remaining=def.duration.amount;old.instanceId=instanceId;return old;}const entry={id,instanceId,remaining:def.duration.amount,unit:def.duration.unit};if(entry.unit!=='instant')this.entries.push(entry);return entry;}
 remove(id){const entry=this.get(id);if(!entry)return;const before=this.onChange('before-expire',entry);this.entries=this.entries.filter(e=>e!==entry);this.onChange('expired',entry,before);return entry;}
 advance(unit){for(const e of [...this.entries])if(e.unit===unit&&--e.remaining<=0)this.remove(e.id);}
 use(id){const e=this.get(id);if(e&&--e.remaining<=0)this.remove(id);}
 multiplier(key){return this.entries.reduce((n,e)=>n*(EFFECT_BY_ID[e.id].params[key]??1),1);}
 param(key){return this.entries.map(e=>EFFECT_BY_ID[e.id].params[key]).find(x=>x!==undefined);}
 snapshot(){return this.entries.map(e=>({...e,source:EFFECT_BY_ID[e.id].source}));}
}
export function durationText(effect){const d=effect.duration??{unit:effect.unit,amount:effect.remaining};const n=d.amount;return ({instant:'Мгновенно',battles:n+' боёв',floors:n+' этажей',rewards:n+' обычных награды',uses:n+' использований',run:'До конца забега',condition:'До следующей подходящей награды'})[d.unit];}
