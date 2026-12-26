import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const art = {};
for(const file of await readdir('public/art')) {
  if (!file.endsWith('.webp') && !['goblin-padla.png','spiked-hedgehog.png','pharmacy-narcomage.png','igor-daughter.png','igor-daughter-rage.png','patient-berserker.png','doctor-malakhrenov.png','reflection-knight.png','almost-immortal-grandpa.png','sturdy-flask.png','bowel-curse.png','offensive-shield.png','laser-designator.png','fate-scroll.png','elven-bread.png','counts-gift.png','argument-fork.png','confidence-pot.png','hustle-socks.png','health-certificate.png','suspicious-broth.png','arena-flooded-archive.png','arena-catacombs.png','boss-folika.png','boss-baby-wolf.png','arena-black-abyss.png','succubus.png','selfie-stick.svg','succubus-corset.svg','intro-crest.png','game-logo.png','tower-courtyard.png','barbarian.png','mage.png','tower-stairs.png','arena-laboratory.png','ui-parchment.png','ui-gold-button.png','item-atlas.png'].includes(file)) continue;
  const type = file.endsWith('.webp') ? 'image/webp' : file.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
  art[file.replace(/\.[^.]+$/, '')] = `data:${type};base64,${(await readFile('public/art/'+file)).toString('base64')}`;
}
let css='';
for(const file of ['style','art','carousel','boss','second-chance','inventory','battle-speed','mobile','journey','reroll','succubus','enemy-details','telemetry/privacy','random-events/event','elements','battle-hud','tower-menu']) {
  let s=await readFile(`src/${file}.css`,'utf8');
  s=s.replace(/@import url\([^;]+;/g,'');
  s=s.replace(/url\(['"]?\/art\/([^)'"?]+)(?:\?[^)'" ]*)?['"]?\)/g,(_,file)=>`url("${art[file.replace(/\.[^.]+$/, '')]}")`);
  css+=s;
}
const bundle=await build({stdin:{contents:"import {Run} from './src/game.js'; import {REWARD_BY_ID} from './src/data.js'; window.__Run=Run; window.__rewards=REWARD_BY_ID; import './src/main.js';",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',define:{'import.meta.env.BASE_URL':"'./'",'import.meta.env.VITE_BLOG_URL':"''",'import.meta.env.DEV':'false','import.meta.env.PROD':'false','import.meta.env.VITE_ELEMENT_TEST_BUILD':'0','import.meta.env.VITE_TELEMETRY_URL':"''"},plugins:[{name:'offline-assets',setup(b){b.onLoad({filter:/\.css$/},()=>({contents:'',loader:'js'}));b.onLoad({filter:/art\.js$/},async a=>({contents:(await readFile(a.path,'utf8')).replace(/export const artUrl =[^\n]+/, 'export const artUrl = id => window.__offlineArt[id] || window.__offlineArt.mage;'),loader:'js'}));b.onLoad({filter:/main\.js$/},async a=>({contents:(await readFile(a.path,'utf8')).replace('${import.meta.env.BASE_URL}art/${id}.svg','${spriteUrl(id)}'),loader:'js'}));}}]});
let html=(await readFile('index.html','utf8')).replace(/<script[\s\S]*?<\/script>/g,'');
html=html.replace('</head>',`<style>${css}</style></head>`);
const script=bundle.outputFiles[0].text.replaceAll('</script','<\\/script');


export {chromium,html,art,bundle};
