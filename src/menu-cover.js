const heroes=['boris','lady','mage-v2','archer'];
const key='magodurov.menu-cover.v1';

export function chooseCover(rng=Math.random,storage=()=>localStorage){
  let last;
  try{last=storage().getItem(key)}catch{}
  const pool=heroes.filter(id=>id!==last);
  const id=last!=='peshik' && rng()<.01 ? 'peshik' : pool[Math.floor(rng()*pool.length)];
  try{storage().setItem(key,id)}catch{}
  return id;
}
