import {test} from 'node:test';
import assert from 'node:assert/strict';
import {joinLoop, loopPosition, preferences, soundScene, tracks} from '../src/soundtrack.js';
import {statSync} from 'node:fs';

test('OST: три темы, пауза, переходы и награды',()=>{
  for(const screen of ['menu','select','intro'])assert.equal(soundScene(screen).track,'menu');
  for(const screen of ['ascent','reward','event-reward','random-event'])assert.equal(soundScene(screen,true).track,'battle');
  assert.equal(soundScene('boss-intro',true).track,null);
  assert.equal(soundScene('battle',true).track,'boss');
  assert.equal(soundScene('defeat').track,null);
  assert.ok(soundScene('reward').level<soundScene('battle').level);
  assert.ok(soundScene('battle',true,true).level<soundScene('battle',true).level);
});
test('OST: точки повтора внутри треков и сохранение фазы при нескольких циклах',()=>{
  for(const [id,t] of Object.entries(tracks)){
    assert.ok(statSync(new URL('../public/music/'+id+'.mp3',import.meta.url)).size>100000);
    assert.ok(t.start>0.18 && t.start<t.end);
    assert.equal(loopPosition(id,.1),.1);
    assert.ok(Math.abs(loopPosition(id,t.end+5*(t.end-t.start)+.3)-t.start-.3)<1e-8);
    const samples=new Float32Array(Math.ceil(t.end*1000));
    samples.fill(1,0,t.start*1000);
    joinLoop({sampleRate:1000,length:samples.length,numberOfChannels:1,getChannelData:()=>samples},t);
    assert.equal(samples[Math.round(t.end*1000)-1],1);
  }
});
test('OST: прежнее отключение звука, новые уровни и нулевая громкость',()=>{
  assert.deepEqual(preferences(null),{music:.35,effects:.65,musicOn:true,effectsOn:true});
  const old=preferences({muted:true,volume:.2});
  assert.equal(old.effects,.2);assert.ok(!old.effectsOn&&!old.musicOn);
  assert.deepEqual(preferences({music:0,effects:2,musicOn:false}),{music:0,effects:1,musicOn:false,effectsOn:true});
});
