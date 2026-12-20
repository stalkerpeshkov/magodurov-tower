import Phaser from 'phaser';
import { CHARACTER_IDS, ENVIRONMENT_IDS, artUrl } from './art.js';
import { ActorContrast } from './actor-contrast.js';
import { CHARACTER_EFFECTS } from './visual-settings.js';
import { renderDensity, fitSprite, spriteAnchor } from './render-layout.js';

// Effect origins on the unflipped hero art: arrow tip, staff crystal, ring light, axe edge.
const HERO_ATTACK_ANCHORS = {
  archer: [0.934, 0.366],
  mage: [0.845, 0.165],
  succubus: [0.838, 0.135],
  barbarian: [0.492, 0.158],
};

export class Arena extends Phaser.Scene {
  constructor() { super('Arena'); this.mode = 'menu'; }
  preload() {
    this.load.on('progress', value => {
      const status = document.getElementById('loading');
      if (status) status.textContent = `Пробуждаем башню… ${Math.round(value * 100)}%`;
    });
    this.load.on('loaderror', () => this.game.events.emit('asset-error'));
    for (const id of [...CHARACTER_IDS, ...ENVIRONMENT_IDS]) this.load.image(id, artUrl(id));
  }
  create() {
    for (const id of [...CHARACTER_IDS, ...ENVIRONMENT_IDS]) {
      if (this.textures.exists(id)) continue;
      const fallback = this.textures.createCanvas(id, 64, 64);
      const context = fallback.getContext();
      context.fillStyle = '#392345'; context.fillRect(0, 0, 64, 64);
      fallback.refresh();
    }
    this.background = this.add.image(180, 320, 'tower-courtyard').setDisplaySize(360, 640);
    this.battleBackground = this.add.image(180, 264, 'arena-laboratory').setDisplaySize(448, 310).setVisible(false);
    for (const id of ENVIRONMENT_IDS.filter(id => id !== 'tower-courtyard')) {
      const texture = this.textures.get(id);
      const source = texture.getSourceImage();
      const top = Math.floor(source.height * 0.52);
      texture.add('ground', 0, 0, top, source.width, source.height - top);
    }
    this.overlayFloor = this.add.image(180, 520, 'arena-laboratory', 'ground').setDisplaySize(360, 240).setVisible(false);
    this.overlayFloorShade = this.add.graphics();
    for (let i = 0; i < 20; i++) {
      this.overlayFloorShade.fillStyle(0x180d2b, 0.42 + i / 20 * 0.3);
      this.overlayFloorShade.fillRect(0, 400 + i * 12, 360, 12);
    }
    if (CHARACTER_EFFECTS) {
      this.shadow1 = this.add.ellipse(88, 390, 104, 18, 0x100721, 0.7);
      this.shadow2 = this.add.ellipse(274, 390, 100, 18, 0x100721, 0.7);
    }
    this.heroSprite = fitSprite(this.add.image(88, 397, 'barbarian').setOrigin(0.5, 1), 211);
    this.enemySprite = fitSprite(this.add.image(274, 397, 'mage').setOrigin(0.5, 1), 205);
    if (CHARACTER_EFFECTS) {
      this.heroContrast = new ActorContrast(this, this.heroSprite, 0xffe6b6);
      this.enemyContrast = new ActorContrast(this, this.enemySprite, 0xdcd2f6);
      this.tweens.add({ targets: this.heroSprite, y: '-=2', duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: this.enemySprite, y: '-=2', duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    for (let i = 0; i < 14; i++) {
      const spark = this.add.circle(Phaser.Math.Between(10, 350), Phaser.Math.Between(150, 400), 0.8, i % 2 ? 0xffbc66 : 0xde9bff, 0.55);
      this.tweens.add({ targets: spark, y: '-=35', alpha: 0, duration: 2000 + i * 190, repeat: -1, delay: i * 150 });
    }
    this.resizeResolution();
    this.game.events.emit('arena-ready');
    document.getElementById('loading')?.remove();
  }
  show(mode, run) {
    this.mode = mode;
    const menu = mode === 'menu';
    const fight = ['boss-intro', 'battle', 'reward', 'event-reward', 'second-chance', 'defeat'].includes(mode);
    this.background.setVisible(!fight);
    this.battleBackground.setVisible(fight);
    // Preserve the existing blurred backdrop for dialogs; the live battle HUD has its own static surface.
    const backdrop = fight && mode !== 'battle';
    this.overlayFloor.setVisible(backdrop);
    if (fight) {
      const texture = run?.location?.texture ?? 'arena-laboratory';
      this.battleBackground.setTexture(texture, '__BASE').setDisplaySize(run?.location?.battleWidth ?? 448, 310);
      if (backdrop) this.overlayFloor.setTexture(texture, 'ground');
    }
    this.overlayFloorShade.setVisible(backdrop);
    this.heroSprite.setTexture(run?.heroId ?? 'barbarian').setVisible(!['select', 'intro', 'ascent','random-event'].includes(mode));
    this.enemySprite.setTexture(menu ? 'mage' : run?.enemyId ?? 'mushroom').setVisible(!['select', 'intro', 'ascent','random-event'].includes(mode));
    // Герои нарисованы вправо, враги — влево. Маг в меню смотрит на Варвара.
    this.enemySprite.setFlipX(menu || this.enemySprite.texture.key === 'madame-kandibober');
    fitSprite(this.heroSprite, menu ? 242 : 211);
    const enemySize = menu ? 230 : run?.enemyPresentation?.size ?? (run?.isBoss ? 215 : 191);
    fitSprite(this.enemySprite, enemySize);
    const heroX = menu ? 77 : run?.heroId === 'archer' ? 100 : 88;
    this.heroSprite.setX(heroX).setAngle(0).setAlpha(['second-chance', 'defeat'].includes(run?.state) ? 0.35 : 1);
    this.shadow1?.setX(heroX);
    const enemyX = menu ? 284 : run?.enemyPresentation?.x ?? (run?.isBoss ? 254 : 274);
    this.enemySprite.setX(enemyX).setAngle(0).setAlpha(mode === 'reward' ? 0.2 : 1);
    this.shadow2?.setX(enemyX);
    this.shadow1?.setVisible(fight); this.shadow2?.setVisible(fight);
    this.heroContrast?.sync(); this.enemyContrast?.sync();
  }
  resizeResolution() {
    if (!this.cameras?.main) return;
    const density = renderDensity();
    const width = 360 * density, height = 640 * density;
    if (this.game.canvas.width !== width || this.game.canvas.height !== height) this.game.scale.resize(width, height);
    // Координаты игры остаются 360×640, размер буфера — по плотности экрана.
    this.cameras.main.setSize(width, height).setZoom(density).centerOn(180, 320);
    this.cameras.main.roundPixels = false;
    this.renderDensity = density;
  }
  setBattleSpeed(speed) {
    this.tweens.timeScale = speed;
    this.time.timeScale = speed;
  }
  hit(event) {
    const heroAttack = event.from === 'hero';
    const target = heroAttack ? this.enemySprite : this.heroSprite;
    const attacker = heroAttack ? this.heroSprite : this.enemySprite;
    const direction = heroAttack ? 1 : -1;
    if(event.status){
      if(event.status==='blast' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        const y=target.y-target.displayHeight*.5;
        for(let i=0;i<12;i++){
          const angle=i*Math.PI/6;
          const spark=this.add.rectangle(target.x,y,8,4,i%2?0xff923a:0xedff68).setRotation(angle).setDepth(4);
          const radius=i%2?33:50;
          this.tweens.add({targets:spark,x:target.x+radius*Math.cos(angle),y:y+radius*Math.sin(angle),
            alpha:0,scale:.4,duration:320,ease:'Quad.easeOut',onComplete:()=>spark.destroy()});
        }
      }
      const [color,mark,offset]={
        blast:['#ffe87a','✹',0],fire:['#ffad38','♨',-34],poison:['#b9ff49','☠',30],blood:['#ff5676',event.slowed?'♦↓':'♦',0],
        thorns:['#83edff','✦',-26],counter:['#ffde72','↩',26]
      }[event.status];
      const text=this.add.text(target.x+offset,event.status==='blast'?250:300,mark+' −'+event.damage,{fontFamily:'Arial',fontSize:'16px',fontStyle:'bold',color,stroke:'#24102c',strokeThickness:4}).setOrigin(.5).setDepth(6);
      this.tweens.add({targets:text,y:text.y-32,alpha:0,duration:720,onComplete:()=>text.destroy()});
      return;
    }
    const startX = attacker.x;
    const targetX = target.x;
    const ranged = attacker.texture.key === 'archer';
    if (!event.reflected && (!event.comboIndex || event.comboIndex === 1)) this.tweens.add({ targets: attacker, x: startX + direction * (ranged ? -3 : 15), angle: direction * (ranged ? -1 : 4), duration: 110, yoyo: true, ease: 'Sine.easeOut', onComplete: () => attacker.setX(startX).setAngle(0) });
    if (event.dodged || event.masked) {
      if (event.dodged) this.tweens.add({ targets: target, x: targetX + 8, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
      else {
        const reflection = this.add.ellipse(targetX, 300, 100, 160, 0xe6faff, 0.2).setStrokeStyle(2, 0xf9df9e).setDepth(2);
        this.tweens.add({ targets: reflection, alpha: 0, duration: 400, onComplete: () => reflection.destroy() });
      }
      const dodgeText = this.add.text(targetX, 248, event.masked ? 'ВИДОК' : 'МИМО!', { fontFamily: 'Arial', fontSize: '23px', fontStyle: 'bold', color: '#b7f4ef', stroke: '#24102c', strokeThickness: 5 }).setOrigin(0.5).setDepth(5);
      this.tweens.add({ targets: dodgeText, y: 211, alpha: 0, duration: 850, onComplete: () => dodgeText.destroy() });
      return;
    }
    if (CHARACTER_EFFECTS) {
      target.setTint(0xffb3ab);
      this.time.delayedCall(140, () => target.clearTint());
    }
    const magical = ['mage', 'succubus', 'fairy-support', 'lady-pronhabl', 'pharmacy-narcomage', 'doctor-malakhrenov', 'boss-fungal-pope', 'boss-necro-auditor', 'boss-folika', 'boss-vaitran'].includes(attacker.texture.key);
    const heroAnchor = heroAttack && HERO_ATTACK_ANCHORS[attacker.texture.key];
    const launch = heroAnchor ? spriteAnchor(attacker, ...heroAnchor) : null;
    const impactY = launch ? target.y - target.displayHeight * 0.55 : 302;
    const sparks = () => {
      for (let i = 0; i < 5; i++) {
        const spark = this.add.rectangle(targetX, impactY, 3, 3, magical ? 0xe1b1ff : 0xffdc93).setDepth(4);
        this.tweens.add({ targets: spark, x: targetX + Phaser.Math.Between(-30, 30), y: impactY + Phaser.Math.Between(-40, 10), alpha: 0, duration: 320, onComplete: () => spark.destroy() });
      }
    };
    const travel = (effect, duration, extra = {}) => this.tweens.add({
      targets: effect, x: targetX, y: impactY, duration, ...extra,
      onComplete: () => { effect.destroy(); sparks(); },
    });

    if (ranged && launch) {
      const facing = attacker.flipX ? Math.PI : 0;
      const aim = facing + Math.atan((impactY - launch.y) / (targetX - launch.x || 1));
      const arrow = this.add.graphics().setPosition(launch.x, launch.y).setRotation(facing).setDepth(3).setName('archer-arrow');
      arrow.lineStyle(3, 0x21152d); arrow.lineBetween(-36, 0, -6, 0);
      arrow.lineStyle(1, 0xe5e8cd); arrow.lineBetween(-36, -1, -6, -1);
      arrow.fillStyle(0xd4ed83); arrow.fillTriangle(0, 0, -9, -4, -9, 4);
      arrow.lineStyle(2, 0x9fc74d); arrow.lineBetween(-34, 0, -40, -4); arrow.lineBetween(-34, 0, -40, 4);
      travel(arrow, 160, { rotation: aim });
    } else if (attacker.texture.key === 'succubus' && launch) {
      const heart = this.add.text(launch.x, launch.y, '♥', { fontFamily: 'Arial', fontSize: '25px', color: '#ff72bd', stroke: '#4b163f', strokeThickness: 3 }).setOrigin(0.5).setDepth(3).setName('succubus-heart');
      travel(heart, 180);
    } else if (magical) {
      const orb = this.add.circle(launch?.x ?? startX + direction * 35, launch?.y ?? 293, 8, attacker.texture.key === 'boss-folika' ? 0xff315e : 0xc983ff).setStrokeStyle(3, 0xffe1ff).setDepth(3);
      if (launch) travel(orb.setName('mage-orb'), 180);
      else {
        this.tweens.add({ targets: orb, x: targetX, duration: 180, onComplete: () => orb.destroy() });
        sparks();
      }
    } else if (launch) {
      // The leading edge of the axe sweep starts on the painted blade, then reaches the target.
      const sweep = this.add.graphics().setPosition(launch.x, launch.y).setAngle(-32).setDepth(3).setName('barbarian-sweep');
      sweep.lineStyle(6, 0xffd77b, 0.95);
      sweep.beginPath(); sweep.arc(-32, 0, 29, -0.85, 0.85); sweep.strokePath();
      sweep.lineStyle(2, 0xfff3c6, 1);
      sweep.beginPath(); sweep.arc(-32, 0, 32, -0.85, 0.85); sweep.strokePath();
      travel(sweep, 155, { angle: 15, alpha: 0.55, ease: 'Cubic.easeIn' });
    } else {
      const slash = this.add.graphics().setDepth(3);
      slash.lineStyle(6, 0xffd77b, 0.95);
      slash.beginPath(); slash.arc(targetX - direction * 20, 305, 45, -1.1, 1.1); slash.strokePath();
      slash.lineStyle(2, 0xfff3c6, 1);
      slash.beginPath(); slash.arc(targetX - direction * 20, 305, 48, -1.1, 1.1); slash.strokePath();
      this.tweens.add({ targets: slash, alpha: 0, duration: 230, onComplete: () => slash.destroy() });
      sparks();
    }
    const label = event.damage === 0 && event.absorbed ? 'ЩИТ' : `−${event.damage}${event.critical ? ' КРИТ!' : event.heavy ? '!' : ''}`;
    const textY = 248 - ((event.comboIndex ?? 1) - 1) * 27;
    const text = this.add.text(targetX, textY, label, { fontFamily: 'Georgia, serif', fontSize: event.critical ? '25px' : event.heavy ? '34px' : '29px', fontStyle: 'bold', color: event.piercing || event.absorbed ? '#98edff' : event.critical ? '#ff886d' : event.heavy ? '#ff9f77' : '#ffdf74', stroke: '#2b1334', strokeThickness: 5 }).setOrigin(0.5).setDepth(5);
    this.tweens.add({ targets: text, y: textY - 34, alpha: 0, duration: 700, onComplete: () => text.destroy() });
  }
  heal(amount, target = 'hero', toy = false) {
    const sprite = target === 'enemy' ? this.enemySprite : this.heroSprite;
    const text = this.add.text(sprite.x - 25, 272, `${toy?'🥒 ':''}+${amount} HP`, { fontFamily: 'Arial', fontSize: '17px', fontStyle: 'bold', color: '#b9f68d', stroke: '#1b2230', strokeThickness: 4 }).setOrigin(0.5).setDepth(5);
    this.tweens.add({ targets: text, y: 235, alpha: 0, duration: 800, onComplete: () => text.destroy() });
  }
  consoleGlitch() {
    const x = this.heroSprite.x;
    const label = this.add.text(x, 202, '30 FPS', {
      fontFamily: 'monospace', fontSize:'21px', fontStyle:'bold',
      color:'#f098ff', stroke:'#250c39', strokeThickness:5
    }).setOrigin(.5).setDepth(6);
    this.tweens.add({targets:label,y:174,alpha:0,duration:620,onComplete:()=>label.destroy()});
    for (const offset of [-1, 1]) {
      const line = this.add.rectangle(x-12*offset, 202+offset*8, 64, 2, 0xe657ff, .8).setDepth(7);
      this.tweens.add({targets:line,x:x+24*offset,alpha:0,duration:160,onComplete:()=>line.destroy()});
    }
  }
  modifierFlash(patch) {
    const x=patch ? this.heroSprite.x : this.enemySprite.x;
    const tint=patch ? 0xb54eff : 0xffd450;
    const ring=this.add.ellipse(x,300,128,155,tint,.14).setStrokeStyle(3,tint,.9).setDepth(2);
    this.tweens.add({targets:ring,scaleX:1.32,scaleY:1.24,alpha:0,duration:440,onComplete:()=>ring.destroy()});
    if (patch) for (const offset of [-1,1]) {
      const line=this.add.rectangle(x,285+offset*24,95,3,0xdc88ff,.85).setDepth(3);
      this.tweens.add({targets:line,x:x+offset*30,alpha:0,duration:170,onComplete:()=>line.destroy()});
    }
  }
  bossEffect(event) {
    const shield = event.type === 'shield';
    const color = shield ? 0x86dfff : 0xff6995;
    const circle = this.add.ellipse(this.enemySprite.x, 302, 120, 160, color, 0.12).setStrokeStyle(3, color, 0.85).setDepth(2);
    this.tweens.add({ targets: circle, alpha: 0, scaleX: 1.2, scaleY: 1.2, duration: 650, onComplete: () => circle.destroy() });
    const text = this.add.text(this.enemySprite.x, 215, shield ? `ЩИТ +${event.value}` : 'ЯРОСТЬ!', { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color: shield ? '#a7f0ff' : '#ff9ab7', stroke: '#24102c', strokeThickness: 4 }).setOrigin(0.5).setDepth(5);
    this.tweens.add({ targets: text, y: 185, alpha: 0, duration: 1100, onComplete: () => text.destroy() });
  }
  update(time, delta) {
    this.game.events.emit('game-step', delta / 1000);
    this.heroContrast?.sync(); this.enemyContrast?.sync();
  }
}

export function createArena() {
  const density = renderDensity();
  return new Phaser.Game({ type: Phaser.AUTO, parent: 'arena', width: 360 * density, height: 640 * density, backgroundColor: '#180d2b', pixelArt: false, antialias: true, scene: Arena, audio: { noAudio: true }, render: { roundPixels: false }, banner: false });
}
