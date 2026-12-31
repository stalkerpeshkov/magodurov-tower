import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyChallenge,applyTrial} from '../src/trials.js';
import {createBook} from '../src/records.js';
import {Run,seededRandom} from '../src/game.js';

const midnight=Date.parse('2027-01-01T00:00:00+03:00');
test('По Москве день меняется в полночь, за 16 дней все пары разные',()=>{
  assert.equal(dailyChallenge(midnight-1).date,'2026-12-31');
  assert.equal(dailyChallenge(midnight).date,'2027-01-01');
  assert.deepEqual(dailyChallenge(midnight),dailyChallenge(midnight+86399999));
  const pairs=new Set();
  for(let i=0;i<16;i++){
    const {heroId,trial}=dailyChallenge(midnight+i*86400000);
    pairs.add(heroId+trial.id);
  }
  assert.equal(pairs.size,16);
});
test('Повтор начинается с теми же предметами и тем же противником',()=>{
  const day=dailyChallenge(midnight);
  function play(){
    const r=new Run(day.heroId,seededRandom(day.seed));
    assert.ok(applyTrial(r,day.trial.id));
    r.daily=day;
    r.startFloor();
    return [r.enemyId,r.items,r.rng()];
  }
  assert.deepEqual(play(),play());
});
test('Дневной рекорд хранится отдельно от обычного испытания',()=>{
  let saved;
  const storage=()=>({getItem:()=>saved,setItem:(_,v)=>saved=v});
  const book=createBook(storage);
  const daily=dailyChallenge(midnight);
  for(const cleared of [17,5]){
    book.track().observe('retreat',{}, {daily,cleared,trial:daily.trial,heroId:daily.heroId});
  }
  const restored=createBook(storage);
  assert.equal(restored.best('daily',daily.date),17);
  assert.equal(restored.best('daily','2027-01-02'),0);
  assert.equal(restored.best(daily.trial.id,daily.heroId),0);
  assert.equal(restored.best('plain',daily.heroId),0);
});
