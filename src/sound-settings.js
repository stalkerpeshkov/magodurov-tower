import {audio} from './audio.js';
import './sound-settings.css';


function channel(id,title,symbol) {
  const percent=Math.round(audio.settings[id]*100);
  return `<fieldset class="mix-row">
    <label><span class="mix-note" aria-hidden="true">${symbol}</span>${title}
      <input type="checkbox" role="switch" data-channel="${id}On" ${audio.settings[id+'On']?'checked':''}>
    </label>
    <div><input type="range" aria-label="Громкость · ${title}" data-channel="${id}" min="0" max="100" value="${percent}" style="--level:${percent}%"><output>${percent}%</output></div>
  </fieldset>`;
}
export function openSound(root) {
  if(root.querySelector('.mix-shade'))return;
  root.insertAdjacentHTML('beforeend',`<div class="mix-shade"><section role="dialog" aria-modal="true" aria-labelledby="mix-title" class="mix-box">
    <span class="mix-emblem" aria-hidden="true">♫</span>
    <h2 id="mix-title">Настройки звука</h2>
    ${channel('music','Музыка','♪')}${channel('effects','Эффекты','ϟ')}
    <button class="gold" data-action="sound-close">ГОТОВО</button>
  </section></div>`);
  const layer=root.querySelector('.mix-shade');
  layer.querySelector('input').focus({preventScroll:true});
  layer.addEventListener('input',({target:t})=>{
    const slider=t.type==='range';
    audio.set(t.dataset.channel,slider?t.valueAsNumber/100:t.checked);
    if(slider){
      t.style.setProperty('--level',t.value+'%');
      t.nextElementSibling.textContent=t.value+'%';
    }
  });
  layer.addEventListener('change',({target})=>{
    if(target.dataset.channel.startsWith('effects'))audio.play('hero');
  });
  layer.addEventListener('click',e=>{if(e.target===layer)closeSound(root);});
  layer.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closeSound(root);}
    if(e.key==='Tab'){
      const nodes=layer.querySelectorAll('input,button');
      const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}
      if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}
    }
  });
}
export function closeSound(root) {
  root.querySelector('.mix-shade')?.remove();
  root.querySelector('[data-action=sound]')?.focus({preventScroll:true});
}
