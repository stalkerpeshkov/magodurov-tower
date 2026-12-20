// One short animation and one number per damage source, even on fast multi-hits.
const palette = {
  fire:    [0xff7224,0xffdf57,'♨',-36,325],
  poison:  [0x65ce38,0xccff59,'☠',34,349],
  blood:   [0xeb154c,0xff869d,'♦',13,293],
  blast:   [0xff6c2d,0xffef80,'✹',-48,269],
  thorns:  [0x30aadd,0x9effff,'✦',-41,368],
  counter: [0xff982a,0xffe887,'↩',35,385]
};

function draw(g,kind,base,light,boost){
  const rim=0x26112f;
  const ray=(x,y,dx,dy,w)=>{
    g.lineStyle(w+3,rim).lineBetween(x,y,dx,dy);
    g.lineStyle(w,base).lineBetween(x,y,dx,dy);
    g.lineStyle(1,light).lineBetween(x,y,dx,dy);
  };
  if(kind==='fire'){
    for(const [x,y,h] of [[-21,5,21],[20,8,28],[0,10,38]]){
      const rows=[[-3,4],[-5,8],[-4,10],[-8,14],[-10,20],[-10,20],[-8,16],[-5,10]];
      const step=h/rows.length;
      for(const [i,[left,width]] of rows.entries()){
        const top=y-h+step*i;
        g.fillStyle(rim).fillRect(x+left-2,top-2,width+4,step+4);
        g.fillStyle(base).fillRect(x+left,top,width,step+1);
        if(i>3)g.fillStyle(light).fillRect(x-4,top,8,step+1);
      }
      g.fillStyle(light).fillRect(x-4,y-h-8,4,4);
    }
  }else if(kind==='poison'){
    for(const [x,y,r] of [[-20,4,8],[0,-12,11],[22,3,6],[15,-29,4],[-19,-21,3]]){
      g.fillStyle(0x311847,.86).fillCircle(x,y,r+2);
      g.lineStyle(3,base).strokeCircle(x,y,r);
      g.fillStyle(light).fillCircle(x-r*.32,y-r*.4,2);
    }
  }else if(kind==='blood'){
    for(const x of [-14,0,14]){
      ray(x-16,19,x+13,-21,4);
      g.fillStyle(base).fillCircle(x-17,27,3);
    }
    if(boost)for(const x of [-12,12])ray(x,27,0,35,3);
  }else if(kind==='counter'){
    for(const x of [-12,4,20]){
      ray(x-10,-18,x+6,0,5);ray(x+6,0,x-10,18,5);
    }
  }else{
    const count=kind==='blast'?12:7;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count, x=Math.cos(a), y=Math.sin(a);
      const r=kind==='blast'&&i%2?48:33;
      ray(x*14,y*14,x*r,y*r,4);
    }
    g.lineStyle(3,light).strokeCircle(0,0,12);
  }
  if(boost)g.lineStyle(2,0xfff2ab).strokeCircle(0,0,38);
}

export function statusImpact(scene,target,event){
  const kind=event.status;
  const [base,light,mark,offset,y]=palette[kind];
  const active=scene.impacts??=new Map();
  const old=active.get(kind);
  const total=(old?.total??0)+event.damage;
  old?.clear();
  const boost=event.slowed||event.synergies?.length;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const x=Math.max(42,Math.min(316,target.x+offset));
  const group=scene.add.container(x,y).setDepth(6).setName('impact-'+kind);
  const label=scene.add.text(0,0,(event.slowed?'♦↓':mark)+' −'+total,{
    fontFamily:'Arial',fontSize:'16px',fontStyle:'bold',color:'#'+light.toString(16).padStart(6,'0'),
    stroke:'#24102c',strokeThickness:4
  }).setOrigin(.5);
  if(label.width>81)label.setScale(81/label.width);
  group.add(label);
  if(!reduced){
    const glyph=scene.add.graphics().setPosition(0,y>350?-35:26);
    group.addAt(glyph,0);
    draw(glyph,kind,base,light,boost);
    glyph.setScale(.5);
    scene.tweens.add({targets:glyph,scale:1,alpha:0,duration:360,ease:'Sine.easeOut'});
  }
  const clear=()=>{
    active.delete(kind);
    scene.tweens.killTweensOf([group,...group.list]);
    group.destroy();
  };
  active.set(kind,{clear,total});
  scene.tweens.add({targets:group,y:reduced?y:y-21,alpha:0,delay:170,duration:390,onComplete:clear});
}
