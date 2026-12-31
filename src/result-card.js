import {HEROES} from './data.js';
import {artUrl} from './art.js';

async function picture(id){
  const img=new Image();
  img.src=artUrl(id);
  await img.decode();
  return img;
}

async function drawCard(run,stats){
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=1920;
  const ctx=canvas.getContext('2d');
  ctx.scale(3,3);
  const [bg,hero]=await Promise.all([picture('tower-courtyard'),picture(run.heroId)]);
  const scale=Math.max(360/bg.width,640/bg.height);
  ctx.drawImage(bg,(360-bg.width*scale)/2,0,bg.width*scale,bg.height*scale);
  const shade=ctx.createLinearGradient(0,0,0,640);
  for(const [pos,color] of [[0,'#180e2afc'],[.19,'#180e2a99'],[.44,'#180e2a33'],[.66,'#210f32fa'],[1,'#160c24']]) shade.addColorStop(pos,color);
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,360,640);
  const gold='#ffdc8d', pink='#ff8ec6';
  function label(str,y,size,color=gold,x=180,width=316){
    ctx.font='900 '+size+'px Rubik, Arial, sans-serif';
    ctx.textAlign='center';
    ctx.fillStyle=color;
    ctx.shadowColor='#160b29';
    ctx.shadowBlur=9;
    ctx.fillText(str,x,y,width);
  }
  label('БОЕВАЯ БАШНЯ',36,20);
  label('МАГОДУРОВ',67,31,pink);
  label(run.daily?'ИСПЫТАНИЕ ДНЯ  •  '+run.daily.label:run.magic?'ЗАПРЕТНАЯ МАГИЯ':run.trial?'ИСПЫТАНИЕ':'ОБЫЧНЫЙ ЗАБЕГ',95,13,'#fff1e3');
  const k=Math.min(305/hero.width,245/hero.height);
  ctx.drawImage(hero,(360-hero.width*k)/2,353-hero.height*k,hero.width*k,hero.height*k);
  label(HEROES[run.heroId].name,379,24,'#fff1e3');
  if(run.trial)label(run.trial.name,399,14,pink);
  label(String(run.cleared),466,72);
  label('ПРОЙДЕНО ЭТАЖЕЙ',488,15,pink);
  const time=Math.floor(stats.seconds/60)+':'+String(Math.floor(stats.seconds%60)).padStart(2,'0');
  [[stats.bosses,'БОССЫ'],[time,'В БОЮ'],[run.items.length,'ПРЕДМЕТЫ']].forEach(([value,name],i)=>{
    label(String(value),535,23,'#fff1e3',72+i*108,99);
    label(name,552,10,gold,72+i*108,99);
  });
  ctx.strokeStyle='#956487';
  ctx.strokeRect(13,13,334,614);
  label('А ты заберёшься выше?',592,18);
  label('@MagodurovTowerBot',614,14,pink);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG'))));
}

export async function openCard(root,run,stats,notify){
  if(root.querySelector('.share-card'))return;
  const panel=document.createElement('section');
  panel.className='archive share-card';
  panel.innerHTML='<h2>Карточка результата</h2><div>Рисуем карточку…</div><button class="secondary">К итогам</button>';
  const close=panel.querySelector('button');
  const content=panel.querySelector('div');
  const recap=root.querySelector('.recap');
  root.append(panel);
  recap.inert=true;
  let url;
  close.onclick=()=>{
    if(url)URL.revokeObjectURL(url);
    panel.remove();
    recap.inert=false;
    recap.querySelector('[data-action=result-card]').focus();
  };
  close.focus();
  panel.onkeydown=e=>{if(e.key==='Escape')close.click()};
  try{
    const blob=await drawCard(run,stats);
    if(!panel.isConnected)return;
    url=URL.createObjectURL(blob);
    const filename='magodurov-'+(run.daily?.date??run.heroId)+'-'+run.cleared+'.png';
    content.innerHTML='<img alt="Итоги забега"><div class="result-actions"><a class="secondary">Скачать PNG</a></div>';
    content.querySelector('img').src=url;
    const link=content.querySelector('a');
    link.href=url;
    link.download=filename;
    const data={files:[new File([blob],filename,{type:'image/png'})]};
    if(navigator.share && navigator.canShare?.(data)){
      const send=document.createElement('button');
      send.className='secondary';
      send.textContent='Поделиться';
      send.onclick=async()=>{
        try{await navigator.share(data)}
        catch(e){if(e.name!=='AbortError')notify('Не удалось отправить. Скачай PNG.')}
      };
      link.after(send);
    }
  }catch{
    if(panel.isConnected)content.textContent='Не удалось создать карточку. Попробуй ещё раз.';
  }
}
